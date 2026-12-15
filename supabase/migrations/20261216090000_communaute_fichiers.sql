-- =====================================================================
-- Fichiers PDF dans les messages et commentaires de la communauté
-- =====================================================================
-- Même dossier privé que les images (communaute/<user_id>/…). Chaque
-- message ou commentaire garde la liste de ses PDF (3 au plus) avec le
-- nom d'origine et la taille, pour les afficher sans relire le stockage.
-- Les vidéos YouTube, elles, ne sont que des liens dans le texte : rien
-- à stocker.

alter table public.posts        add column files jsonb not null default '[]'::jsonb;
alter table public.post_replies add column files jsonb not null default '[]'::jsonb;

alter table public.posts
  add constraint posts_files_check
    check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 3);
alter table public.post_replies
  add constraint post_replies_files_check
    check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 3);

-- Un message peut ne contenir qu'un PDF.
alter table public.posts drop constraint posts_contenu_check;
alter table public.posts
  add constraint posts_contenu_check
    check (char_length(body) >= 1 or cardinality(images) >= 1 or jsonb_array_length(files) >= 1);
alter table public.post_replies drop constraint post_replies_contenu_check;
alter table public.post_replies
  add constraint post_replies_contenu_check
    check (char_length(body) >= 1 or cardinality(images) >= 1 or jsonb_array_length(files) >= 1);

-- Un membre ne peut joindre que des PDF de son propre dossier, avec un
-- nom lisible et une taille plausible.
create or replace function public.check_post_files()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from jsonb_array_elements(new.files) as f
    where jsonb_typeof(f) <> 'object'
       or coalesce(f->>'path', '') !~ ('^' || new.author_id::text || '/[A-Za-z0-9_-]{1,64}\.pdf$')
       or char_length(coalesce(f->>'name', '')) not between 1 and 120
       or jsonb_typeof(f->'size') is distinct from 'number'
       or (f->>'size')::numeric not between 1 and 20971520
  ) then
    raise exception 'fichier invalide' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger posts_files before insert or update of files, author_id on public.posts
  for each row execute function public.check_post_files();
create trigger post_replies_files before insert or update of files, author_id on public.post_replies
  for each row execute function public.check_post_files();

-- ---- stockage : le dossier accepte aussi les PDF (20 Mo) ---------------
-- Les photos restent réduites à ~1 Mo dans le navigateur avant l'envoi.
update storage.buckets
   set file_size_limit = 20971520,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
 where id = 'communaute';
