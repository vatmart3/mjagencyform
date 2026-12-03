-- =====================================================================
-- Espace MJ FORM — schéma de base
--
-- Toutes les tables du projet sont posées ici, y compris celles qui ne
-- serviront qu'aux étapes suivantes (paiements, ateliers, Comptoir,
-- parrainage, niveaux, attestations) : les politiques d'accès se pensent
-- mieux d'un seul tenant, et les étapes suivantes n'auront qu'à ajouter
-- des fonctions, pas à refondre les tables.
--
-- Règles qui valent pour tout le fichier :
--   • RLS activée sur CHAQUE table, sans exception.
--   • Le rôle `anon` n'a droit à rien : la plateforme est entièrement
--     privée. Seul `authenticated` reçoit des politiques.
--   • Les écritures sensibles (achats, inscriptions, réservations,
--     attestations) ne sont ouvertes qu'aux admins ; le webhook Stripe
--     écrit avec la clé service_role, qui contourne la RLS.
--   • `(select auth.uid())` plutôt que `auth.uid()` : Postgres l'évalue
--     une fois par requête au lieu d'une fois par ligne.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type public.user_role         as enum ('stagiaire', 'admin');
create type public.publication_status as enum ('brouillon', 'publiee');
create type public.workshop_status   as enum ('brouillon', 'publie', 'annule', 'termine');
create type public.access_source     as enum ('gratuit', 'achat', 'manuel', 'parrainage');
create type public.booking_status    as enum ('en_attente', 'confirmee', 'annulee');
create type public.purchase_kind     as enum ('formation', 'atelier');
create type public.purchase_status   as enum ('en_attente', 'payee', 'remboursee', 'annulee');
create type public.post_category     as enum ('questions', 'reussites', 'annonces');
create type public.reward_kind       as enum ('reduction', 'formation_offerte');

-- ---------------------------------------------------------------------
-- Utilitaire : updated_at
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =====================================================================
-- PROFILS
-- =====================================================================
create table public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               text not null,
  first_name          text not null default '' check (char_length(first_name) <= 80),
  last_name           text not null default '' check (char_length(last_name) <= 80),
  company             text check (char_length(company) <= 160),
  avatar_path         text,
  role                public.user_role not null default 'stagiaire',
  referral_code       text not null unique,
  referred_by         uuid references public.profiles (id) on delete set null,
  stripe_customer_id  text unique,
  -- Dernier niveau de maîtrise dont le passage a été montré à l'écran :
  -- sert à ne jouer l'animation de passage de niveau qu'une fois.
  last_seen_level     smallint not null default 1,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint profiles_no_self_referral check (referred_by is null or referred_by <> id)
);

create index profiles_referred_by_idx on public.profiles (referred_by);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Rôle admin ? Fonction SECURITY DEFINER : elle lit `profiles` sans
-- repasser par la RLS de `profiles`, ce qui évite toute récursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

-- Code de parrainage lisible : 4 lettres du prénom + 4 caractères sans
-- ambiguïté (pas de 0/O ni de 1/I/L).
create or replace function public.generate_referral_code(p_first_name text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  prefix text;
  candidate text;
  i int;
begin
  prefix := upper(left(regexp_replace(
    translate(coalesce(p_first_name, ''),
      'àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ',
      'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'),
    '[^A-Za-z]', '', 'g'), 4));
  if prefix = '' then prefix := 'MJ'; end if;
  loop
    candidate := prefix || '-';
    for i in 1..4 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where referral_code = candidate);
  end loop;
  return candidate;
end;
$$;

-- Création du profil à l'inscription.
-- Les métadonnées viennent du formulaire, donc du navigateur : on n'y
-- lit QUE le prénom, le nom, l'entreprise et le code de parrainage saisi.
-- Le rôle n'en est jamais tiré.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_first text := left(trim(coalesce(meta ->> 'first_name', '')), 80);
  v_last  text := left(trim(coalesce(meta ->> 'last_name', '')), 80);
  v_company text := nullif(left(trim(coalesce(meta ->> 'company', '')), 160), '');
  v_code  text := upper(trim(coalesce(meta ->> 'referral_code', '')));
  v_referrer uuid;
begin
  if v_code <> '' then
    select id into v_referrer from public.profiles where referral_code = v_code;
  end if;

  insert into public.profiles (id, email, first_name, last_name, company, referral_code, referred_by)
  values (new.id, coalesce(new.email, ''), v_first, v_last, v_company,
          public.generate_referral_code(v_first), v_referrer);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- L'email du profil suit celui du compte.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- Un stagiaire peut modifier son prénom, son nom, son entreprise et sa
-- photo. Le reste (rôle, code, parrain, client Stripe, email) n'est
-- modifiable que par un admin ou par le serveur (service_role, pour qui
-- auth.uid() est nul).
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    new.role               := old.role;
    new.referral_code      := old.referral_code;
    new.referred_by        := old.referred_by;
    new.stripe_customer_id := old.stripe_customer_id;
    new.email              := old.email;
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();

alter table public.profiles enable row level security;

create policy "profil : lecture du sien ou admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profil : modification du sien ou admin"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

create policy "profil : suppression par admin"
  on public.profiles for delete to authenticated
  using ((select public.is_admin()));
-- Pas de politique INSERT : le profil naît du trigger sur auth.users.

-- Ce que les autres membres voient de vous (Comptoir, questions sous les
-- leçons) : prénom, initiale du nom, photo, rôle. Jamais l'email,
-- l'entreprise ou le client Stripe. La vue s'exécute avec les droits de
-- son propriétaire, c'est voulu : elle n'expose que ces colonnes.
create view public.member_cards
with (security_barrier = true)
as
  select
    p.id,
    p.first_name,
    case when p.last_name = '' then '' else left(p.last_name, 1) || '.' end as last_initial,
    p.avatar_path,
    p.role
  from public.profiles p;

-- =====================================================================
-- FORMATIONS → MODULES → LEÇONS
-- =====================================================================
create table public.formations (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title                text not null check (char_length(title) between 1 and 160),
  subtitle             text,
  description          text,
  cover_path           text,
  is_free              boolean not null default false,
  -- Prix en centimes. NULL = « à définir » : la formation ne peut pas
  -- être achetée tant qu'il n'est pas fixé.
  price_online_cents   integer check (price_online_cents >= 0),
  price_onsite_cents   integer check (price_onsite_cents >= 0),
  duration_minutes     integer check (duration_minutes >= 0),
  status               public.publication_status not null default 'brouillon',
  position             integer not null default 0,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create trigger formations_touch before update on public.formations
  for each row execute function public.touch_updated_at();

create table public.modules (
  id              uuid primary key default gen_random_uuid(),
  formation_id    uuid not null references public.formations (id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 160),
  description     text,
  position        integer not null default 0,
  -- Seuil de réussite du quiz de fin de module, en %.
  quiz_pass_percent smallint not null default 80 check (quiz_pass_percent between 0 and 100),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index modules_formation_idx on public.modules (formation_id, position);
create trigger modules_touch before update on public.modules
  for each row execute function public.touch_updated_at();

-- Le PROGRAMME d'une leçon (titre, durée, ordre) est visible de tous les
-- membres, même formation verrouillée : c'est ce qui donne envie. Son
-- CONTENU (vidéo, diaporama, texte, ressources) vit dans des tables à
-- part, réservées à ceux qui y ont droit.
create table public.lessons (
  id               uuid primary key default gen_random_uuid(),
  module_id        uuid not null references public.modules (id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 160),
  summary          text,
  position         integer not null default 0,
  duration_minutes integer check (duration_minutes >= 0),
  has_video        boolean not null default false,
  has_slides       boolean not null default false,
  -- Leçon d'essai : ouverte à tous les membres, même sans achat.
  is_preview       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index lessons_module_idx on public.lessons (module_id, position);
create trigger lessons_touch before update on public.lessons
  for each row execute function public.touch_updated_at();

create table public.lesson_contents (
  lesson_id       uuid primary key references public.lessons (id) on delete cascade,
  body            text,                 -- texte de la leçon (Markdown)
  video_path      text,                 -- chemin dans le bucket « formations »
  video_duration_seconds integer,
  slides_path     text,                 -- PDF dans le bucket « formations »
  slide_images    text[] not null default '{}', -- ou une suite d'images
  updated_at      timestamptz not null default now()
);

create trigger lesson_contents_touch before update on public.lesson_contents
  for each row execute function public.touch_updated_at();

create table public.lesson_resources (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 160),
  kind        text not null default 'fichier', -- prompt, modèle, fiche…
  file_path   text not null,
  size_bytes  bigint,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create index lesson_resources_lesson_idx on public.lesson_resources (lesson_id, position);

-- ---------------------------------------------------------------------
-- Droits d'accès à une formation
-- ---------------------------------------------------------------------
create table public.enrollments (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  formation_id  uuid not null references public.formations (id) on delete cascade,
  source        public.access_source not null,
  granted_by    uuid references public.profiles (id) on delete set null,
  note          text,
  created_at    timestamptz not null default now(),
  primary key (user_id, formation_id)
);

create index enrollments_formation_idx on public.enrollments (formation_id);

-- Toutes les fonctions d'accès sont SECURITY DEFINER : elles lisent les
-- tables sans repasser par leur RLS (pas de récursion), et ne renvoient
-- qu'un booléen sur l'utilisateur courant.
create or replace function public.has_formation_access(p_formation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_admin()
    or exists (
      select 1 from public.formations f
      where f.id = p_formation_id and f.status = 'publiee' and f.is_free
    )
    or exists (
      select 1 from public.enrollments e
      join public.formations f on f.id = e.formation_id
      where e.formation_id = p_formation_id
        and e.user_id = (select auth.uid())
        and f.status = 'publiee'
    );
$$;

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
        or (f.status = 'publiee' and l.is_preview)
        or public.has_formation_access(f.id)
      )
  );
$$;

create or replace function public.is_formation_published(p_formation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.formations where id = p_formation_id and status = 'publiee');
$$;

create or replace function public.formation_of_module(p_module_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select formation_id from public.modules where id = p_module_id;
$$;

alter table public.formations       enable row level security;
alter table public.modules          enable row level security;
alter table public.lessons          enable row level security;
alter table public.lesson_contents  enable row level security;
alter table public.lesson_resources enable row level security;
alter table public.enrollments      enable row level security;

-- Catalogue : toute formation publiée est visible (verrouillée ou non).
create policy "formations : lecture des publiées"
  on public.formations for select to authenticated
  using (status = 'publiee' or (select public.is_admin()));
create policy "formations : écriture admin"
  on public.formations for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "modules : lecture du programme publié"
  on public.modules for select to authenticated
  using (public.is_formation_published(formation_id) or (select public.is_admin()));
create policy "modules : écriture admin"
  on public.modules for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "leçons : lecture du programme publié"
  on public.lessons for select to authenticated
  using (public.is_formation_published(public.formation_of_module(module_id)) or (select public.is_admin()));
create policy "leçons : écriture admin"
  on public.lessons for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "contenu : lecture si accès à la leçon"
  on public.lesson_contents for select to authenticated
  using (public.has_lesson_access(lesson_id));
create policy "contenu : écriture admin"
  on public.lesson_contents for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "ressources : lecture si accès à la leçon"
  on public.lesson_resources for select to authenticated
  using (public.has_lesson_access(lesson_id));
create policy "ressources : écriture admin"
  on public.lesson_resources for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "inscriptions : lecture des siennes ou admin"
  on public.enrollments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "inscriptions : écriture admin"
  on public.enrollments for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- =====================================================================
-- PROGRESSION, NOTES
-- =====================================================================
create table public.lesson_progress (
  user_id                 uuid not null references public.profiles (id) on delete cascade,
  lesson_id               uuid not null references public.lessons (id) on delete cascade,
  video_position_seconds  integer not null default 0 check (video_position_seconds >= 0),
  completed_at            timestamptz,
  updated_at              timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index lesson_progress_recent_idx on public.lesson_progress (user_id, updated_at desc);
create trigger lesson_progress_touch before update on public.lesson_progress
  for each row execute function public.touch_updated_at();

create table public.lesson_notes (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  lesson_id   uuid not null references public.lessons (id) on delete cascade,
  content     text not null default '' check (char_length(content) <= 20000),
  updated_at  timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create trigger lesson_notes_touch before update on public.lesson_notes
  for each row execute function public.touch_updated_at();

alter table public.lesson_progress enable row level security;
alter table public.lesson_notes    enable row level security;

create policy "progression : lecture de la sienne ou admin"
  on public.lesson_progress for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "progression : création si accès"
  on public.lesson_progress for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_lesson_access(lesson_id));
create policy "progression : mise à jour de la sienne"
  on public.lesson_progress for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.has_lesson_access(lesson_id));
create policy "progression : remise à zéro de la sienne"
  on public.lesson_progress for delete to authenticated
  using (user_id = (select auth.uid()));

-- Les notes sont strictement personnelles : même un admin ne les lit pas.
create policy "notes : les siennes uniquement"
  on public.lesson_notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.has_lesson_access(lesson_id));

-- =====================================================================
-- QUIZ DE FIN DE MODULE
-- =====================================================================
create table public.quiz_questions (
  id          uuid primary key default gen_random_uuid(),
  module_id   uuid not null references public.modules (id) on delete cascade,
  prompt      text not null check (char_length(prompt) between 1 and 1000),
  explanation text,  -- montrée après la réponse
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

create index quiz_questions_module_idx on public.quiz_questions (module_id, position);

create table public.quiz_choices (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.quiz_questions (id) on delete cascade,
  label       text not null check (char_length(label) between 1 and 500),
  position    integer not null default 0
);

create index quiz_choices_question_idx on public.quiz_choices (question_id, position);

-- Le corrigé vit dans sa propre table, lisible des seuls admins : un
-- stagiaire qui interroge l'API directement ne peut pas lire les bonnes
-- réponses. La correction se fera côté base (fonction, étape 6).
create table public.quiz_answer_keys (
  choice_id   uuid primary key references public.quiz_choices (id) on delete cascade,
  is_correct  boolean not null default false
);

create table public.quiz_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  module_id   uuid not null references public.modules (id) on delete cascade,
  score_percent smallint not null check (score_percent between 0 and 100),
  passed      boolean not null,
  answers     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index quiz_attempts_user_module_idx on public.quiz_attempts (user_id, module_id, created_at desc);

create or replace function public.has_module_access(p_module_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_formation_access(public.formation_of_module(p_module_id));
$$;

alter table public.quiz_questions   enable row level security;
alter table public.quiz_choices     enable row level security;
alter table public.quiz_answer_keys enable row level security;
alter table public.quiz_attempts    enable row level security;

create policy "quiz : questions si accès"
  on public.quiz_questions for select to authenticated
  using (public.has_module_access(module_id));
create policy "quiz : questions écriture admin"
  on public.quiz_questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "quiz : choix si accès"
  on public.quiz_choices for select to authenticated
  using (exists (
    select 1 from public.quiz_questions q
    where q.id = question_id and public.has_module_access(q.module_id)
  ));
create policy "quiz : choix écriture admin"
  on public.quiz_choices for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "quiz : corrigé admin uniquement"
  on public.quiz_answer_keys for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Pas d'INSERT direct : une tentative n'est enregistrée que par la
-- fonction de correction, sinon on pourrait s'écrire un 100 %.
create policy "quiz : tentatives, lecture des siennes ou admin"
  on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "quiz : tentatives, suppression admin"
  on public.quiz_attempts for delete to authenticated
  using ((select public.is_admin()));

-- =====================================================================
-- QUESTIONS SOUS LES LEÇONS
-- =====================================================================
create table public.lesson_questions (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 4000),
  is_resolved boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index lesson_questions_lesson_idx on public.lesson_questions (lesson_id, created_at desc);
create trigger lesson_questions_touch before update on public.lesson_questions
  for each row execute function public.touch_updated_at();

create table public.lesson_answers (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.lesson_questions (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 8000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index lesson_answers_question_idx on public.lesson_answers (question_id, created_at);
create trigger lesson_answers_touch before update on public.lesson_answers
  for each row execute function public.touch_updated_at();

alter table public.lesson_questions enable row level security;
alter table public.lesson_answers   enable row level security;

create policy "questions : lecture si accès à la leçon"
  on public.lesson_questions for select to authenticated
  using (public.has_lesson_access(lesson_id));
create policy "questions : poser la sienne si accès"
  on public.lesson_questions for insert to authenticated
  with check (author_id = (select auth.uid()) and public.has_lesson_access(lesson_id));
create policy "questions : modifier la sienne ou admin"
  on public.lesson_questions for update to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()))
  with check (author_id = (select auth.uid()) or (select public.is_admin()));
create policy "questions : supprimer la sienne ou admin"
  on public.lesson_questions for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

create policy "réponses : lecture si accès à la question"
  on public.lesson_answers for select to authenticated
  using (exists (
    select 1 from public.lesson_questions q
    where q.id = question_id and public.has_lesson_access(q.lesson_id)
  ));
create policy "réponses : écriture admin"
  on public.lesson_answers for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()) and author_id = (select auth.uid()));

-- =====================================================================
-- ATELIERS EN PRÉSENTIEL
-- =====================================================================
create table public.workshops (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null check (char_length(title) between 1 and 160),
  theme            text,
  description      text,
  starts_at        timestamptz not null,
  duration_minutes integer not null default 120 check (duration_minutes > 0),
  location_name    text not null default 'Sète',
  address          text,
  price_cents      integer not null check (price_cents >= 0),
  capacity         integer not null check (capacity > 0),
  status           public.workshop_status not null default 'brouillon',
  -- Formation en ligne dont l'atelier est la version présentielle.
  formation_id     uuid references public.formations (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index workshops_upcoming_idx on public.workshops (status, starts_at);
create trigger workshops_touch before update on public.workshops
  for each row execute function public.touch_updated_at();

create table public.workshop_bookings (
  id                          uuid primary key default gen_random_uuid(),
  workshop_id                 uuid not null references public.workshops (id) on delete cascade,
  user_id                     uuid not null references public.profiles (id) on delete cascade,
  status                      public.booking_status not null default 'en_attente',
  -- Une réservation en attente de paiement bloque la place jusqu'à
  -- cette heure (durée de vie de la session Stripe Checkout).
  hold_expires_at             timestamptz,
  attended                    boolean not null default false,
  amount_cents                integer not null default 0 check (amount_cents >= 0),
  stripe_checkout_session_id  text unique,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  confirmed_at                timestamptz
);

-- Une seule réservation vivante par personne et par atelier.
create unique index workshop_bookings_one_live_idx
  on public.workshop_bookings (workshop_id, user_id)
  where status <> 'annulee';
create index workshop_bookings_user_idx on public.workshop_bookings (user_id, created_at desc);
create trigger workshop_bookings_touch before update on public.workshop_bookings
  for each row execute function public.touch_updated_at();

-- Places RÉELLEMENT restantes : capacité moins les réservations
-- confirmées et celles en attente de paiement encore valides. C'est le
-- seul chiffre que l'interface a le droit d'afficher.
create or replace function public.workshop_seats_left(p_workshop_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(0, w.capacity - (
    select count(*)::int from public.workshop_bookings b
    where b.workshop_id = w.id
      and (b.status = 'confirmee'
           or (b.status = 'en_attente' and b.hold_expires_at > now()))
  ))
  from public.workshops w
  where w.id = p_workshop_id
    and (w.status in ('publie', 'termine') or public.is_admin());
$$;

alter table public.workshops         enable row level security;
alter table public.workshop_bookings enable row level security;

create policy "ateliers : lecture des publiés"
  on public.workshops for select to authenticated
  using (status in ('publie', 'termine', 'annule') or (select public.is_admin()));
create policy "ateliers : écriture admin"
  on public.workshops for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- La réservation passe par le serveur (contrôle des places + Stripe) :
-- un stagiaire ne fait que lire les siennes.
create policy "réservations : lecture des siennes ou admin"
  on public.workshop_bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "réservations : écriture admin"
  on public.workshop_bookings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- =====================================================================
-- ACHATS (renseignés par le webhook Stripe)
-- =====================================================================
create table public.purchases (
  id                          uuid primary key default gen_random_uuid(),
  user_id                     uuid not null references public.profiles (id) on delete cascade,
  kind                        public.purchase_kind not null,
  formation_id                uuid references public.formations (id) on delete set null,
  booking_id                  uuid references public.workshop_bookings (id) on delete set null,
  amount_cents                integer not null check (amount_cents >= 0),
  currency                    text not null default 'eur',
  status                      public.purchase_status not null default 'en_attente',
  stripe_checkout_session_id  text unique,
  stripe_payment_intent_id    text,
  stripe_invoice_id           text,
  stripe_coupon_id            text,
  created_at                  timestamptz not null default now(),
  paid_at                     timestamptz,
  constraint purchases_target check (
    (kind = 'formation' and formation_id is not null)
    or (kind = 'atelier' and booking_id is not null)
  )
);

create index purchases_user_idx on public.purchases (user_id, created_at desc);

-- Journal des événements Stripe déjà traités : le webhook est rejoué
-- par Stripe en cas d'échec, il doit être idempotent.
create table public.stripe_events (
  id          text primary key,
  type        text not null,
  received_at timestamptz not null default now()
);

alter table public.purchases     enable row level security;
alter table public.stripe_events enable row level security;

create policy "achats : lecture des siens ou admin"
  on public.purchases for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
-- Aucune écriture côté navigateur : seul le webhook (service_role) écrit.
create policy "événements stripe : lecture admin"
  on public.stripe_events for select to authenticated
  using ((select public.is_admin()));

-- =====================================================================
-- LE COMPTOIR (communauté)
-- =====================================================================
create table public.posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles (id) on delete cascade,
  category    public.post_category not null,
  title       text not null check (char_length(title) between 1 and 160),
  body        text not null check (char_length(body) between 1 and 8000),
  is_pinned   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index posts_feed_idx on public.posts (category, is_pinned desc, created_at desc);
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

create table public.post_replies (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts (id) on delete cascade,
  author_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 4000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index post_replies_post_idx on public.post_replies (post_id, created_at);
create trigger post_replies_touch before update on public.post_replies
  for each row execute function public.touch_updated_at();

-- Seul un admin épingle ; un auteur qui modifie son post ne peut pas
-- s'épingler lui-même.
create or replace function public.protect_post_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_pinned := false;
    else
      new.is_pinned := old.is_pinned;
      new.author_id := old.author_id;
      new.category  := old.category;
    end if;
  end if;
  return new;
end;
$$;

create trigger posts_protect before insert or update on public.posts
  for each row execute function public.protect_post_columns();

alter table public.posts        enable row level security;
alter table public.post_replies enable row level security;

create policy "comptoir : lecture par les membres"
  on public.posts for select to authenticated
  using (true);
create policy "comptoir : publier (annonces réservées aux admins)"
  on public.posts for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (category <> 'annonces' or (select public.is_admin()))
  );
create policy "comptoir : modifier le sien ou admin"
  on public.posts for update to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()))
  with check (author_id = (select auth.uid()) or (select public.is_admin()));
create policy "comptoir : supprimer le sien ou admin"
  on public.posts for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

create policy "comptoir : réponses, lecture"
  on public.post_replies for select to authenticated
  using (true);
create policy "comptoir : répondre"
  on public.post_replies for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "comptoir : réponses, modifier la sienne ou admin"
  on public.post_replies for update to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()))
  with check (author_id = (select auth.uid()) or (select public.is_admin()));
create policy "comptoir : réponses, supprimer la sienne ou admin"
  on public.post_replies for delete to authenticated
  using (author_id = (select auth.uid()) or (select public.is_admin()));

-- =====================================================================
-- PARRAINAGE
-- =====================================================================
-- Une seule ligne (id = 1) : les seuils réglés par l'admin.
create table public.referral_settings (
  id                         smallint primary key default 1 check (id = 1),
  discount_threshold         integer not null default 2 check (discount_threshold > 0),  -- [X] filleuls
  discount_percent           integer not null default 20 check (discount_percent between 1 and 100),
  free_formation_threshold   integer not null default 5 check (free_formation_threshold > 0), -- [Y] filleuls
  free_formation_id          uuid references public.formations (id) on delete set null,
  -- Un filleul « compte » s'il a acheté quelque chose (formation ou atelier).
  count_only_buyers          boolean not null default true,
  updated_at                 timestamptz not null default now()
);

create trigger referral_settings_touch before update on public.referral_settings
  for each row execute function public.touch_updated_at();

create table public.referral_rewards (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  kind                  public.reward_kind not null,
  threshold             integer not null,
  discount_percent      integer,
  formation_id          uuid references public.formations (id) on delete set null,
  stripe_coupon_id      text,
  stripe_promotion_code text,
  redeemed_at           timestamptz,
  created_at            timestamptz not null default now(),
  -- Une récompense par palier et par personne.
  unique (user_id, kind, threshold)
);

alter table public.referral_settings enable row level security;
alter table public.referral_rewards  enable row level security;

create policy "parrainage : réglages lisibles par les membres"
  on public.referral_settings for select to authenticated
  using (true);
create policy "parrainage : réglages modifiés par admin"
  on public.referral_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "récompenses : lecture des siennes ou admin"
  on public.referral_rewards for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "récompenses : écriture admin"
  on public.referral_rewards for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Statistiques de parrainage de l'utilisateur courant, sans exposer qui
-- sont ses filleuls au-delà de leur nombre.
create or replace function public.my_referral_stats()
returns table (signed_up integer, purchased integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::int from public.profiles p where p.referred_by = (select auth.uid())),
    (select count(distinct p.id)::int
       from public.profiles p
       join public.purchases pu on pu.user_id = p.id and pu.status = 'payee'
      where p.referred_by = (select auth.uid()));
$$;

-- =====================================================================
-- NIVEAUX DE MAÎTRISE IA
-- =====================================================================
-- Paliers réglables. Points : 1 par module validé (quiz réussi), 3 par
-- atelier présentiel suivi — un atelier compte davantage.
create table public.mastery_levels (
  rank        smallint primary key check (rank between 1 and 10),
  name        text not null unique,
  min_points  integer not null unique check (min_points >= 0),
  description text
);

create table public.mastery_settings (
  id                     smallint primary key default 1 check (id = 1),
  points_per_module      integer not null default 1 check (points_per_module >= 0),
  points_per_workshop    integer not null default 3 check (points_per_workshop >= 0)
);

alter table public.mastery_levels   enable row level security;
alter table public.mastery_settings enable row level security;

create policy "niveaux : lisibles par les membres"
  on public.mastery_levels for select to authenticated using (true);
create policy "niveaux : écriture admin"
  on public.mastery_levels for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "barème : lisible par les membres"
  on public.mastery_settings for select to authenticated using (true);
create policy "barème : écriture admin"
  on public.mastery_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- =====================================================================
-- ATTESTATIONS DE FIN DE FORMATION
-- =====================================================================
create sequence public.certificate_number_seq start 1;

create table public.certificates (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  formation_id     uuid not null references public.formations (id) on delete restrict,
  -- Numéro lisible et continu (MJF-2026-0001) : utile pour Qualiopi.
  number           text not null unique default (
    'MJF-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.certificate_number_seq')::text, 4, '0')
  ),
  -- Copie figée au moment de l'émission : l'attestation ne doit pas
  -- changer si la formation est renommée ensuite.
  holder_name      text not null,
  formation_title  text not null,
  duration_minutes integer,
  completed_at     timestamptz not null default now(),
  pdf_path         text,
  created_at       timestamptz not null default now(),
  unique (user_id, formation_id)
);

alter table public.certificates enable row level security;

create policy "attestations : lecture des siennes ou admin"
  on public.certificates for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "attestations : écriture admin"
  on public.certificates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- =====================================================================
-- DROITS : rien pour anon, le strict nécessaire pour authenticated
-- =====================================================================
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;

grant select on public.member_cards to authenticated;
revoke all on public.member_cards from anon;

grant execute on function
  public.is_admin(),
  public.has_formation_access(uuid),
  public.has_lesson_access(uuid),
  public.has_module_access(uuid),
  public.is_formation_published(uuid),
  public.formation_of_module(uuid),
  public.workshop_seats_left(uuid),
  public.my_referral_stats()
to authenticated;

-- Fonctions de trigger : jamais appelables directement.
revoke execute on function
  public.handle_new_user(),
  public.handle_user_email_change(),
  public.protect_profile_columns(),
  public.protect_post_columns(),
  public.touch_updated_at(),
  public.generate_referral_code(text)
from authenticated;

-- Les tables créées plus tard n'hériteront pas d'un accès anon.
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon, public;
