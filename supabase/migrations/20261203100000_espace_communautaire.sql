-- =====================================================================
-- Espace MJ FORM — l'espace communautaire
-- Communauté · Salle de classe · Calendrier (ateliers + lives) · Membres
-- · À propos.
--
-- Ajoute : la présentation publique d'un membre (titre court + bio, qu'il
-- écrit lui-même), sa dernière présence, le calcul du niveau de maîtrise,
-- les lives en ligne et les inscriptions « Je serai là ».
-- =====================================================================

-- ---------------------------------------------------------------------
-- Profil : ce que le membre choisit de montrer aux autres
-- ---------------------------------------------------------------------
-- L'entreprise saisie à l'inscription reste privée. Le « titre » (ex.
-- « Fleuriste · Sète ») et la bio sont écrits par le membre pour la page
-- Membres : il décide de ce qui s'affiche.
alter table public.profiles
  add column headline     text check (char_length(headline) <= 80),
  add column bio          text check (char_length(bio) <= 280),
  add column last_seen_at timestamptz;

-- Présence : appelée par l'application au plus une fois par minute.
create or replace function public.mark_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
     set last_seen_at = now()
   where id = (select auth.uid())
     and (last_seen_at is null or last_seen_at < now() - interval '1 minute');
$$;

-- ---------------------------------------------------------------------
-- Niveau de maîtrise
-- ---------------------------------------------------------------------
-- Un module est validé quand son quiz est réussi ; un module sans quiz,
-- quand toutes ses leçons sont terminées. Un atelier compte s'il a été
-- suivi (présence cochée par l'équipe).
create or replace function public.mastery_points(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with validated as (
    select m.id
      from public.modules m
     where exists (select 1 from public.quiz_questions q where q.module_id = m.id)
       and exists (select 1 from public.quiz_attempts a
                    where a.module_id = m.id and a.user_id = p_user_id and a.passed)
    union
    select m.id
      from public.modules m
     where not exists (select 1 from public.quiz_questions q where q.module_id = m.id)
       and exists (select 1 from public.lessons l where l.module_id = m.id)
       and not exists (
         select 1 from public.lessons l
          where l.module_id = m.id
            and not exists (select 1 from public.lesson_progress lp
                             where lp.lesson_id = l.id and lp.user_id = p_user_id
                               and lp.completed_at is not null))
  )
  select coalesce((select count(*) from validated), 0)::integer
           * coalesce((select points_per_module from public.mastery_settings where id = 1), 1)
       + coalesce((select count(*) from public.workshop_bookings b
                    where b.user_id = p_user_id and b.status = 'confirmee' and b.attended), 0)::integer
           * coalesce((select points_per_workshop from public.mastery_settings where id = 1), 3);
$$;

create or replace function public.mastery_rank(p_user_id uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(rank), 1)::smallint
    from public.mastery_levels
   where min_points <= public.mastery_points(p_user_id);
$$;

-- ---------------------------------------------------------------------
-- Ce que les membres voient les uns des autres
-- ---------------------------------------------------------------------
-- Toujours jamais : email, nom complet, entreprise, client Stripe.
-- Les nouvelles colonnes s'ajoutent à la fin : la vue est remplacée sans
-- être supprimée.
create or replace view public.member_cards
with (security_barrier = true)
as
  select
    p.id,
    p.first_name,
    case when p.last_name = '' then '' else left(p.last_name, 1) || '.' end as last_initial,
    p.avatar_path,
    p.role,
    p.headline,
    p.bio,
    p.created_at as joined_at,
    p.last_seen_at,
    public.mastery_rank(p.id) as level_rank,
    -- Les formations suivies (titres courts), pour les filtres de la page Membres.
    coalesce((select array_agg(e.formation_id order by e.created_at)
                from public.enrollments e where e.user_id = p.id), '{}') as formation_ids,
    (select count(*) from public.workshop_bookings b
      where b.user_id = p.id and b.status = 'confirmee' and b.attended)::integer as workshops_attended
  from public.profiles p;

revoke all on public.member_cards from anon, public;
grant select on public.member_cards to authenticated;

-- ---------------------------------------------------------------------
-- Lives en ligne (calendrier)
-- ---------------------------------------------------------------------
create table public.live_sessions (
  id               uuid primary key default gen_random_uuid(),
  title            text not null check (char_length(title) between 1 and 160),
  description      text check (char_length(description) <= 2000),
  starts_at        timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes between 5 and 600),
  -- Lien de la visio : réservé aux membres connectés (RLS), jamais public.
  join_url         text check (join_url ~ '^https://'),
  -- Leçon où le replay est rangé après le live.
  replay_lesson_id uuid references public.lessons (id) on delete set null,
  status           public.publication_status not null default 'brouillon',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index live_sessions_upcoming_idx on public.live_sessions (status, starts_at);
create trigger live_sessions_touch before update on public.live_sessions
  for each row execute function public.touch_updated_at();

create table public.live_rsvps (
  live_id    uuid not null references public.live_sessions (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (live_id, user_id)
);

create index live_rsvps_user_idx on public.live_rsvps (user_id);

alter table public.live_sessions enable row level security;
alter table public.live_rsvps    enable row level security;

create policy "lives : membres lisent les lives publiés"
  on public.live_sessions for select to authenticated
  using (status = 'publiee' or (select public.is_admin()));
create policy "lives : écriture admin"
  on public.live_sessions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "inscriptions live : lecture des siennes ou admin"
  on public.live_rsvps for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "inscriptions live : s'inscrire à un live publié"
  on public.live_rsvps for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.live_sessions s
                 where s.id = live_id and s.status = 'publiee' and s.starts_at > now() - interval '2 hours')
  );
create policy "inscriptions live : se désinscrire"
  on public.live_rsvps for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- ---------------------------------------------------------------------
-- Droits
-- ---------------------------------------------------------------------
revoke all on public.live_sessions, public.live_rsvps from anon, public;
grant select, insert, update, delete on public.live_sessions, public.live_rsvps to authenticated;

revoke all on function public.mark_seen(), public.mastery_points(uuid), public.mastery_rank(uuid) from anon, public;
revoke all on function public.mastery_points(uuid) from authenticated;
grant execute on function public.mark_seen(), public.mastery_rank(uuid) to authenticated;
-- mastery_points reste interne : la vue member_cards l'appelle avec les
-- droits de son propriétaire. Un membre lit son propre total par my_mastery().
create or replace function public.my_mastery()
returns table (points integer, rank smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select public.mastery_points((select auth.uid())), public.mastery_rank((select auth.uid()));
$$;
revoke all on function public.my_mastery() from anon, public;
grant execute on function public.my_mastery() to authenticated;
