-- =====================================================================
-- Avis des stagiaires
-- =====================================================================
-- Un avis est laissé à la fin d'une formation, par quelqu'un qui l'a.
-- Il n'est JAMAIS publié tout seul : l'équipe le valide dans le
-- back-office, et seulement si la personne a donné son accord de
-- publication. Tant qu'aucun avis n'est publié, aucun bloc « avis »
-- n'apparaît nulle part.

create table public.avis (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid references public.profiles (id) on delete set null,
  formation_id  uuid not null references public.formations (id) on delete cascade,
  prenom        text not null check (char_length(trim(prenom)) between 1 and 80),
  metier        text check (char_length(metier) <= 80),
  ville         text check (char_length(ville) <= 80),
  texte         text not null check (char_length(trim(texte)) between 10 and 1200),
  -- Case cochée par la personne : « J'accepte que mon avis soit publié ».
  accord_publication boolean not null default false,
  publie        boolean not null default false,
  publie_le     timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- Pas de publication sans accord.
  constraint avis_publie_avec_accord check (not publie or accord_publication)
);

-- Un avis par personne et par formation.
create unique index avis_un_par_formation_idx on public.avis (user_id, formation_id) where user_id is not null;
create index avis_publies_idx on public.avis (formation_id, publie_le desc) where publie;

create trigger avis_touch before update on public.avis
  for each row execute function public.touch_updated_at();

-- Un stagiaire ne publie pas son avis lui-même et ne change pas de nom
-- de formation après coup.
create or replace function public.protect_avis_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.publie    := false;
      new.publie_le := null;
    else
      new.publie       := old.publie;
      new.publie_le    := old.publie_le;
      new.user_id      := old.user_id;
      new.formation_id := old.formation_id;
    end if;
  end if;
  if new.publie and new.publie_le is null then
    new.publie_le := now();
  elsif not new.publie then
    new.publie_le := null;
  end if;
  return new;
end;
$$;

create trigger avis_protect before insert or update on public.avis
  for each row execute function public.protect_avis_columns();

alter table public.avis enable row level security;

-- Lecture : le sien, ou l'équipe. Les avis publiés sont montrés aux
-- visiteurs par le serveur (colonnes publiques seulement).
create policy "avis : lecture du sien ou admin"
  on public.avis for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Écrire : seulement à son nom, et pour une formation qu'on a.
create policy "avis : écrire le sien pour une formation suivie"
  on public.avis for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_formation_access(formation_id));

create policy "avis : modifier le sien (non publié) ou admin"
  on public.avis for update to authenticated
  using ((user_id = (select auth.uid()) and not publie) or (select public.is_admin()))
  with check (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "avis : supprimer le sien ou admin"
  on public.avis for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

revoke all on public.avis from anon;
