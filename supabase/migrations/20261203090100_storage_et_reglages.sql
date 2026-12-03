-- =====================================================================
-- Espace MJ FORM — stockage privé et réglages par défaut
--
-- Trois buckets, tous PRIVÉS : aucun fichier n'a d'URL publique. Le
-- serveur produit une URL signée de courte durée, avec la session de
-- l'utilisateur — donc en passant par les politiques ci-dessous. Un
-- stagiaire qui n'a pas acheté une formation ne peut pas signer l'URL
-- d'une de ses vidéos, même en appelant l'API Storage à la main.
--
-- Arborescence attendue :
--   formations/<formation_id>/<lesson_id>/<fichier>   vidéos, PDF, ressources
--   formations/<formation_id>/couverture.<ext>        visuel de la formation
--   avatars/<user_id>/<fichier>                       photo de profil
--   attestations/<user_id>/<fichier>.pdf              attestations générées
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('formations',   'formations',   false, null, null),
  ('avatars',      'avatars',      false, 5242880,
     array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('attestations', 'attestations', false, 10485760, array['application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Convertit un segment de chemin en uuid sans lever d'erreur : un nom de
-- dossier inattendu doit refuser l'accès, pas faire planter la requête.
create or replace function public.try_uuid(p text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

grant execute on function public.try_uuid(text) to authenticated;

-- ---- formations ------------------------------------------------------
create policy "stockage formations : lecture si accès"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'formations'
    and (
      public.has_formation_access(public.try_uuid((storage.foldername(name))[1]))
      or public.has_lesson_access(public.try_uuid((storage.foldername(name))[2]))
      -- La couverture d'une formation publiée est visible de tous les
      -- membres : elle illustre aussi les cartes verrouillées.
      or (
        array_length(storage.foldername(name), 1) = 1
        and storage.filename(name) like 'couverture.%'
        and public.is_formation_published(public.try_uuid((storage.foldername(name))[1]))
      )
    )
  );

create policy "stockage formations : écriture admin"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'formations' and (select public.is_admin()));
create policy "stockage formations : modification admin"
  on storage.objects for update to authenticated
  using (bucket_id = 'formations' and (select public.is_admin()))
  with check (bucket_id = 'formations' and (select public.is_admin()));
create policy "stockage formations : suppression admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'formations' and (select public.is_admin()));

-- ---- avatars ---------------------------------------------------------
create policy "stockage avatars : lecture par les membres"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
create policy "stockage avatars : dépôt dans son dossier"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
create policy "stockage avatars : remplacement dans son dossier"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  )
  with check (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
create policy "stockage avatars : suppression dans son dossier"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );

-- ---- attestations ----------------------------------------------------
create policy "stockage attestations : lecture des siennes ou admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'attestations'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
create policy "stockage attestations : écriture admin"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'attestations' and (select public.is_admin()));
create policy "stockage attestations : suppression admin"
  on storage.objects for delete to authenticated
  using (bucket_id = 'attestations' and (select public.is_admin()));

-- =====================================================================
-- Réglages par défaut (modifiables ensuite depuis le back-office)
-- =====================================================================
insert into public.referral_settings (id) values (1) on conflict (id) do nothing;
insert into public.mastery_settings  (id) values (1) on conflict (id) do nothing;

insert into public.mastery_levels (rank, name, min_points, description) values
  (1, 'Curieux',      0,  'Vous découvrez ce que l''IA peut faire pour votre commerce.'),
  (2, 'Praticien',    3,  'Vous utilisez l''IA chaque semaine pour des tâches concrètes.'),
  (3, 'Bâtisseur',    10, 'Vous construisez vos propres outils et routines IA.'),
  (4, 'Architecte IA', 20, 'Vous concevez des agents et des systèmes IA complets.')
on conflict (rank) do nothing;
