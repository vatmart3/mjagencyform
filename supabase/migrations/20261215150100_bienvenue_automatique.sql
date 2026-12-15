-- =====================================================================
-- Chaque nouveau membre est annoncé dans la communauté
-- =====================================================================
-- La publication part de la BASE, pas du site : elle a lieu quel que soit
-- le chemin d'inscription (formulaire, email confirmé, compte créé à la
-- main dans Supabase), une seule fois par membre, et jamais avant que
-- l'adresse soit confirmée.
--
-- Elle ne montre que ce que les membres voient déjà les uns des autres
-- (prénom, initiale) : jamais l'entreprise ni l'email, saisis en privé.

-- « Membre n° 12 », gravé à l'arrivée : ne bouge plus ensuite.
alter table public.posts add column member_no integer check (member_no > 0);

-- Un membre = une seule arrivée, même si un déclencheur part deux fois.
create unique index posts_bienvenue_unique_idx on public.posts (author_id)
  where category = 'bienvenue';

create or replace function public.publish_welcome()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first text;
  v_no    integer;
begin
  select first_name into v_first
    from public.profiles where id = new.id and role = 'stagiaire';
  if coalesce(v_first, '') = '' then
    return new;
  end if;

  -- Deux inscriptions à la même seconde ne prennent pas le même numéro.
  perform pg_advisory_xact_lock(hashtext('mjform.bienvenue'));
  select greatest(
           (select count(*) from public.profiles where role = 'stagiaire'),
           coalesce((select max(member_no) from public.posts), 0) + 1)
    into v_no;

  insert into public.posts (author_id, category, title, body, member_no)
  values (new.id, 'bienvenue', v_first || ' rejoint MJ FORM',
          'Un bonjour, une question sur son métier : la conversation commence ici.', v_no)
  on conflict do nothing;
  return new;
exception when others then
  -- Une annonce ratée ne doit JAMAIS empêcher quelqu'un de s'inscrire.
  raise warning 'bienvenue non publiée pour % : %', new.id, sqlerrm;
  return new;
end;
$$;

-- Les déclencheurs d'un même événement partent par ordre alphabétique :
-- « on_auth_user_welcome » passe après « on_auth_user_created », qui crée
-- le profil.
create trigger on_auth_user_welcome
  after insert on auth.users
  for each row when (new.email_confirmed_at is not null)
  execute function public.publish_welcome();

create trigger on_auth_user_welcome_confirmed
  after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.publish_welcome();

-- ---------------------------------------------------------------------
-- Personne ne fabrique une fausse arrivée
-- ---------------------------------------------------------------------
drop policy "comptoir : publier (annonces réservées aux admins)" on public.posts;
create policy "comptoir : publier (annonces aux admins, arrivées à la base)"
  on public.posts for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and category <> 'bienvenue'
    and (category <> 'annonces' or (select public.is_admin()))
  );

create or replace function public.protect_post_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_pinned := false;
      -- Le numéro n'existe que sur une arrivée, que seule la base publie.
      if new.category <> 'bienvenue' then new.member_no := null; end if;
    else
      new.is_pinned := old.is_pinned;
      new.author_id := old.author_id;
      new.category  := old.category;
      new.member_no := old.member_no;
      if old.category = 'bienvenue' then
        new.title := old.title;
        new.body  := old.body;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- « Dire bonjour » : un geste par membre et par arrivée
-- ---------------------------------------------------------------------
create table public.post_waves (
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_waves_user_idx on public.post_waves (user_id);
alter table public.post_waves enable row level security;

create policy "bonjours : lecture par les membres"
  on public.post_waves for select to authenticated
  using (true);
create policy "bonjours : en son nom, à un autre membre"
  on public.post_waves for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.posts p
                 where p.id = post_id and p.category = 'bienvenue'
                   and p.author_id <> (select auth.uid()))
  );
create policy "bonjours : reprendre le sien"
  on public.post_waves for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.post_waves from anon, authenticated, public;
grant select, insert, delete on public.post_waves to authenticated;
grant all on public.post_waves to service_role;
revoke all on function public.publish_welcome() from anon, authenticated, public;
