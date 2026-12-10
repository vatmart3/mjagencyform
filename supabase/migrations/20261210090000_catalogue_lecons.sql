-- =====================================================================
-- Catalogue en 3 parcours et page leçon interactive.
-- Migration ADDITIVE : on ajoute des colonnes et on élargit deux
-- politiques ; aucune donnée existante n'est supprimée.
-- =====================================================================

-- ---- Formations : parcours, numéro, niveau, réflexes, suite conseillée ----
alter table public.formations
  -- socle (pour tous), pro (au travail), perso (vie de tous les jours)
  add column if not exists track text check (track in ('socle', 'pro', 'perso')),
  -- Numéro affiché dans le catalogue (1 à 16…).
  add column if not exists number smallint check (number between 1 and 99),
  -- « Débutant », « Niveau 1 », « Niveau 1-2 », « Tous niveaux »…
  add column if not exists level text check (char_length(level) <= 40),
  -- Les 6 réflexes travaillés par la formation (pastilles des cartes).
  add column if not exists reflexes text[] not null default '{}'
    check (reflexes <@ array['Demander', 'Contextualiser', 'Vérifier', 'Protéger', 'Réutiliser', 'Automatiser']::text[]),
  -- Formation conseillée après celle-ci (écran « Formation terminée »).
  add column if not exists next_formation_id uuid references public.formations (id) on delete set null;

-- ---- Leçons : publiée ou brouillon ----
-- Une leçon en brouillon reste dans le sommaire (« Bientôt disponible »),
-- mais son contenu n'est lisible que par l'équipe.
alter table public.lessons
  add column if not exists status public.publication_status not null default 'publiee';

-- ---- Contenu de la leçon : l'essentiel en 3 points et les blocs ----
-- Dans lesson_contents (et non lessons) : ce sont des contenus payants,
-- protégés par has_lesson_access.
alter table public.lesson_contents
  add column if not exists essentials text[] not null default '{}'
    check (cardinality(essentials) <= 5),
  -- [{ id, type: prompt | quiz | afaire | espace, … }] — voir src/lib/blocks.ts
  add column if not exists blocks jsonb not null default '[]'::jsonb
    check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) <= 65536);

-- ---- Ressources : un fichier du stockage privé OU un lien https ----
alter table public.lesson_resources
  add column if not exists url text check (url is null or url ~ '^https://[^\s]+$');
alter table public.lesson_resources alter column file_path drop not null;
alter table public.lesson_resources drop constraint if exists lesson_resources_source_check;
alter table public.lesson_resources
  add constraint lesson_resources_source_check check (file_path is not null or url is not null);

-- ---- Accès à une leçon : les brouillons restent réservés à l'équipe ----
create or replace function public.has_lesson_access(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.lessons l
    join public.modules m on m.id = l.module_id
    join public.formations f on f.id = m.formation_id
    where l.id = p_lesson_id
      and (
        public.is_admin()
        or (
          f.status = 'publiee'
          and l.status = 'publiee'
          and (l.is_preview or public.has_formation_access(f.id))
        )
      )
  );
$$;

create or replace function public.formation_of_lesson(p_lesson_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.formation_id from public.lessons l join public.modules m on m.id = l.module_id where l.id = p_lesson_id;
$$;

grant execute on function public.formation_of_lesson(uuid) to authenticated;

-- ---- Réponses des élèves : aussi dans une leçon d'essai ----
-- Une leçon gratuite (« Bienvenue ») s'ouvre sans acheter la formation :
-- l'élève doit pouvoir y enregistrer ses réponses. lesson_id dit dans
-- quelle leçon la réponse a été donnée ; il n'ouvre que CETTE leçon.
alter table public.exercise_responses
  add column if not exists lesson_id uuid references public.lessons (id) on delete cascade;

drop policy if exists "exercices : création si accès" on public.exercise_responses;
drop policy if exists "exercices : modification si accès" on public.exercise_responses;

create policy "exercices : création si accès"
  on public.exercise_responses for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      public.has_formation_access(formation_id)
      or (
        lesson_id is not null
        and public.formation_of_lesson(lesson_id) = formation_id
        and public.has_lesson_access(lesson_id)
      )
    )
  );
create policy "exercices : modification si accès"
  on public.exercise_responses for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      public.has_formation_access(formation_id)
      or (
        lesson_id is not null
        and public.formation_of_lesson(lesson_id) = formation_id
        and public.has_lesson_access(lesson_id)
      )
    )
  );

create index if not exists formations_track_idx on public.formations (track, number);
