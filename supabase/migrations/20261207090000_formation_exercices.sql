-- =====================================================================
-- Formations interactives : vidéo par module, cahier PDF, page de fin,
-- et réponses des élèves aux exercices (fiche, grille, quiz, listes).
-- Migration ADDITIVE : rien d'existant n'est modifié ni supprimé.
-- =====================================================================

-- ---- Réglages de la formation ----------------------------------------
alter table public.formations
  -- Numéro du premier module : 0 quand la formation commence par un
  -- module « Bienvenue » (0.1, 0.2…), 1 sinon.
  add column if not exists first_module_number smallint not null default 1
    check (first_module_number in (0, 1)),
  -- Lien du questionnaire de satisfaction (page de fin).
  add column if not exists survey_url text
    check (survey_url is null or survey_url ~ '^https://[^\s]+$'),
  -- Cahier PDF, dans le bucket privé « formations » : <formation_id>/cahier.pdf.
  -- Ce n'est qu'un chemin : le fichier ne sort que par un lien signé,
  -- pour les élèves qui ont accès (politique de stockage existante).
  add column if not exists workbook_path text,
  -- Texte de la page de fin (Markdown), affiché après la dernière leçon.
  add column if not exists outro text;

-- ---- Titre et durée de la vidéo de chaque module (visibles dans le programme) ----
alter table public.modules
  add column if not exists video_title text check (char_length(video_title) <= 160),
  add column if not exists video_minutes smallint check (video_minutes between 1 and 600);

-- ---- Adresse de la vidéo de chaque module ------------------------------
-- Table à part : le programme (modules) est lisible par tous les membres,
-- l'adresse de la vidéo seulement par ceux qui ont accès à la formation.
create table if not exists public.module_videos (
  module_id   uuid primary key references public.modules (id) on delete cascade,
  -- Lien https (YouTube, Vimeo, fichier vidéo) ou chemin dans le bucket
  -- privé « formations » (servi alors par lien signé).
  source      text not null check (char_length(source) between 1 and 500),
  updated_at  timestamptz not null default now()
);

create trigger module_videos_touch before update on public.module_videos
  for each row execute function public.touch_updated_at();

alter table public.module_videos enable row level security;

create policy "vidéos de module : lecture si accès"
  on public.module_videos for select to authenticated
  using (
    exists (
      select 1 from public.modules m
      where m.id = module_id and public.has_formation_access(m.formation_id)
    )
  );
create policy "vidéos de module : écriture admin"
  on public.module_videos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---- Réponses des élèves aux exercices --------------------------------
-- Une ligne par exercice et par élève (clé : « fiche », « quiz-1-6 »,
-- « fini:2.3 »…). Strictement personnelles : même l'équipe ne les lit pas.
create table if not exists public.exercise_responses (
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  formation_id  uuid not null references public.formations (id) on delete cascade,
  key           text not null check (key ~ '^[a-z0-9][a-z0-9:._-]{0,79}$'),
  data          jsonb not null check (pg_column_size(data) <= 32768),
  updated_at    timestamptz not null default now(),
  primary key (user_id, formation_id, key)
);

create trigger exercise_responses_touch before update on public.exercise_responses
  for each row execute function public.touch_updated_at();

alter table public.exercise_responses enable row level security;

create policy "exercices : lecture des siennes"
  on public.exercise_responses for select to authenticated
  using (user_id = (select auth.uid()));
create policy "exercices : création si accès"
  on public.exercise_responses for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_formation_access(formation_id));
create policy "exercices : modification si accès"
  on public.exercise_responses for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.has_formation_access(formation_id));
create policy "exercices : suppression des siennes"
  on public.exercise_responses for delete to authenticated
  using (user_id = (select auth.uid()));
