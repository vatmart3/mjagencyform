-- =====================================================================
-- Images dans les messages et commentaires de la communauté
-- =====================================================================
-- Les fichiers vont dans le dossier privé « communaute », rangés par
-- membre : communaute/<user_id>/<nom>.<ext>. Chaque message ou commentaire
-- garde la liste de ses images (4 au plus). Un message peut n'avoir qu'une
-- image, sans texte ; un commentaire aussi.

alter table public.posts        add column images text[] not null default '{}';
alter table public.post_replies add column images text[] not null default '{}';

alter table public.posts drop constraint posts_body_check;
alter table public.posts
  add constraint posts_body_check check (char_length(body) <= 8000),
  add constraint posts_images_check check (cardinality(images) <= 4),
  add constraint posts_contenu_check check (char_length(body) >= 1 or cardinality(images) >= 1);

alter table public.post_replies drop constraint post_replies_body_check;
alter table public.post_replies
  add constraint post_replies_body_check check (char_length(body) <= 4000),
  add constraint post_replies_images_check check (cardinality(images) <= 4),
  add constraint post_replies_contenu_check check (char_length(body) >= 1 or cardinality(images) >= 1);

-- Un membre ne peut joindre que des images de son propre dossier.
create or replace function public.check_post_images()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.images) as p
    where p !~ ('^' || new.author_id::text || '/[A-Za-z0-9_-]{1,64}\.(jpg|png|webp|gif)$')
  ) then
    raise exception 'image invalide' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger posts_images before insert or update of images, author_id on public.posts
  for each row execute function public.check_post_images();
create trigger post_replies_images before insert or update of images, author_id on public.post_replies
  for each row execute function public.check_post_images();

-- ---- stockage --------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('communaute', 'communaute', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "stockage communaute : lecture par les membres"
  on storage.objects for select to authenticated
  using (bucket_id = 'communaute');
create policy "stockage communaute : dépôt dans son dossier"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'communaute'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "stockage communaute : suppression dans son dossier ou admin"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'communaute'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
