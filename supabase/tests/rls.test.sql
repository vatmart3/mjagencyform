-- =====================================================================
-- Tests de la RLS — joués par scripts/test-db.sh sur un Postgres jetable
-- (shim Supabase + migrations + seed). Chaque vérification affiche
-- « ok » ou fait échouer le script.
-- =====================================================================
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on

create schema tests;
grant usage on schema tests to anon, authenticated, service_role;

create function tests.ok(label text, cond boolean) returns text
language plpgsql as $$
begin
  if cond is distinct from true then
    raise exception 'ÉCHEC : %', label;
  end if;
  return 'ok — ' || label;
end $$;

-- Exécute une requête et renvoie vrai si elle est refusée PAR LES DROITS
-- (RLS ou privilèges). Toute autre erreur — faute de frappe, contrainte —
-- remonte et fait échouer le script : un test ne doit pas « passer »
-- pour une mauvaise raison.
create function tests.refused(sql text) returns boolean
language plpgsql as $$
begin
  execute sql;
  return false;
exception when insufficient_privilege then
  return true;
end $$;

create function tests.duplicate(sql text) returns boolean
language plpgsql as $$
begin
  execute sql;
  return false;
exception when unique_violation then
  return true;
end $$;

create function tests.missing_column(sql text) returns boolean
language plpgsql as $$
begin
  execute sql;
  return false;
exception when undefined_column then
  return true;
end $$;

grant execute on all functions in schema tests to anon, authenticated, service_role;

-- Se faire passer pour quelqu'un.
create function tests.as_user(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, false);
  perform set_config('request.jwt.claim.sub', p_id::text, false);
end $$;
grant execute on function tests.as_user(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Comptes : une admin, deux stagiaires (le second parrainé par le 1er)
-- ---------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.fr', '{"first_name":"Jérémy","last_name":"Admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'lea@test.fr',
     '{"first_name":"Léa","last_name":"Martin","company":"Boulangerie Léa","role":"admin"}');

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';

select tests.ok('le profil naît avec l''inscription',
  exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'
          and first_name = 'Léa' and company = 'Boulangerie Léa'));
select tests.ok('un « role » glissé dans les métadonnées est ignoré',
  (select role from public.profiles where id = '00000000-0000-0000-0000-0000000000b1') = 'stagiaire');
select tests.ok('code de parrainage au format LEA-XXXX',
  (select referral_code from public.profiles where id = '00000000-0000-0000-0000-0000000000b1') ~ '^LEA-[A-Z2-9]{4}$');

insert into auth.users (id, email, raw_user_meta_data)
select '00000000-0000-0000-0000-0000000000c1', 'tom@test.fr',
  json_build_object('first_name', 'Tom', 'last_name', 'Durand',
    'referral_code', lower(referral_code))::jsonb
from public.profiles where id = '00000000-0000-0000-0000-0000000000b1';

select tests.ok('le parrain est retrouvé (code insensible à la casse)',
  (select referred_by from public.profiles where id = '00000000-0000-0000-0000-0000000000c1')
  = '00000000-0000-0000-0000-0000000000b1');

-- Une formation en brouillon, pour vérifier qu'elle reste invisible.
insert into public.formations (slug, title, status) values ('brouillon-secret', 'Brouillon', 'brouillon');

-- Contenu des leçons (comme le ferait l'admin).
insert into public.lesson_contents (lesson_id, body)
select id, 'Contenu de ' || title from public.lessons
on conflict (lesson_id) do update set body = excluded.body;
-- L'équipe publie les leçons de la formation 3 (les autres restent en brouillon).
update public.lessons set status = 'publiee'
where module_id in (select m.id from public.modules m join public.formations f on f.id = m.formation_id
                    where f.slug = 'bases-ia-commerce');

-- Un quiz avec son corrigé.
with q as (
  insert into public.quiz_questions (module_id, prompt)
  select m.id, 'Question test' from public.modules m
  join public.formations f on f.id = m.formation_id
  where f.slug = 'bases-ia-commerce' and m.position = 1
  returning id
), c as (
  insert into public.quiz_choices (question_id, label) select id, 'Bonne réponse' from q returning id
)
insert into public.quiz_answer_keys (choice_id, is_correct) select id, true from c;

-- Fichiers de stockage.
insert into storage.objects (bucket_id, name)
select 'formations', f.id || '/' || l.id || '/video.mp4'
from public.formations f join public.modules m on m.formation_id = f.id
join public.lessons l on l.module_id = m.id
where f.slug = 'bases-ia-commerce';
insert into storage.objects (bucket_id, name)
select 'formations', id || '/couverture.webp' from public.formations where slug = 'bases-ia-commerce';
insert into storage.objects (bucket_id, name) values
  ('attestations', '00000000-0000-0000-0000-0000000000c1/attestation.pdf'),
  ('formations', 'pas-un-uuid/fichier.pdf');

-- =====================================================================
-- ANONYME : rien du tout
-- =====================================================================
set role anon;
select tests.ok('anon : formations refusées',   tests.refused('select * from public.formations'));
select tests.ok('anon : profils refusés',       tests.refused('select * from public.profiles'));
select tests.ok('anon : annuaire refusé',       tests.refused('select * from public.member_cards'));
select tests.ok('anon : ateliers refusés',      tests.refused('select * from public.workshops'));
select tests.ok('anon : is_admin() refusée',    tests.refused('select public.is_admin()'));
select tests.ok('anon : aucun fichier visible', (select count(*) from storage.objects) = 0);
reset role;

-- =====================================================================
-- STAGIAIRE SANS ACHAT (Léa)
-- =====================================================================
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');

select tests.ok('stagiaire : voit son profil', (select count(*) from public.profiles) = 1);
select tests.ok('stagiaire : ne voit pas l''email des autres',
  not exists (select 1 from public.profiles where email = 'tom@test.fr'));
select tests.ok('stagiaire : voit l''annuaire réduit',
  (select count(*) from public.member_cards) = 3);
select tests.ok('stagiaire : l''annuaire n''a pas de colonne email',
  tests.missing_column('select email from public.member_cards'));

update public.profiles set first_name = 'Léa-Rose', role = 'admin', referral_code = 'TRICHE-0000'
  where id = '00000000-0000-0000-0000-0000000000b1';
select tests.ok('stagiaire : peut changer son prénom',
  (select first_name from public.profiles) = 'Léa-Rose');
select tests.ok('stagiaire : ne peut pas se donner le rôle admin',
  (select role from public.profiles) = 'stagiaire');
select tests.ok('stagiaire : ne peut pas changer son code',
  (select referral_code from public.profiles) <> 'TRICHE-0000');
update public.profiles set first_name = 'Pirate' where id = '00000000-0000-0000-0000-0000000000c1';
reset role;
select tests.ok('stagiaire : ne peut pas modifier le profil d''un autre',
  (select first_name from public.profiles where id = '00000000-0000-0000-0000-0000000000c1') = 'Tom');
set role authenticated;

select tests.ok('catalogue : 16 formations publiées visibles, pas le brouillon',
  (select count(*) from public.formations) = 16);
select tests.ok('catalogue : 3 parcours (socle, pro, perso)',
  (select count(distinct track) from public.formations) = 3);
select tests.ok('programme : 120 leçons visibles même verrouillées',
  (select count(*) from public.lessons) = 120);
select tests.ok('programme : une leçon « Bienvenue » gratuite par formation',
  (select count(*) from public.lessons where is_preview) = 16);
select tests.ok('contenu : seules les leçons d''essai PUBLIÉES sont lisibles (pas les brouillons)',
  (select count(*) from public.lesson_contents) = 2);
select tests.ok('contenu : has_lesson_access faux sur une leçon d''essai en brouillon',
  not public.has_lesson_access((select l.id from public.lessons l join public.modules m on m.id = l.module_id
    join public.formations f on f.id = m.formation_id where f.number = 1 and l.is_preview)));

-- Réponses aux exercices dans une leçon d'essai, sans avoir la formation.
select tests.ok('exercices : réponse acceptée dans la leçon d''essai',
  not tests.refused($$insert into public.exercise_responses (user_id, formation_id, lesson_id, key, data)
    select '00000000-0000-0000-0000-0000000000b1', f.id, l.id, 'b:essai', '{"text":"ok"}'::jsonb
    from public.formations f join public.modules m on m.formation_id = f.id join public.lessons l on l.module_id = m.id
    where f.slug = 'creer-son-agent-ia' and l.is_preview$$));
select tests.ok('exercices : refusée sans leçon (formation non achetée)',
  tests.refused($$insert into public.exercise_responses (user_id, formation_id, key, data)
    select '00000000-0000-0000-0000-0000000000b1', id, 'b:sans-lecon', '{}'::jsonb
    from public.formations where slug = 'creer-son-agent-ia'$$));
select tests.ok('exercices : refusée dans une leçon payante',
  tests.refused($$insert into public.exercise_responses (user_id, formation_id, lesson_id, key, data)
    select '00000000-0000-0000-0000-0000000000b1', f.id, l.id, 'b:payante', '{}'::jsonb
    from public.formations f join public.modules m on m.formation_id = f.id join public.lessons l on l.module_id = m.id
    where f.slug = 'creer-son-agent-ia' and not l.is_preview limit 1$$));
select tests.ok('exercices : refusée avec la leçon d''essai d''une AUTRE formation',
  tests.refused($$insert into public.exercise_responses (user_id, formation_id, lesson_id, key, data)
    select '00000000-0000-0000-0000-0000000000b1', f.id,
      (select l.id from public.lessons l join public.modules m on m.id = l.module_id
       join public.formations g on g.id = m.formation_id where g.slug = 'creer-son-agent-ia' and l.is_preview),
      'b:autre', '{}'::jsonb
    from public.formations f where f.slug = 'maitriser-claude'$$));
select tests.ok('quiz : questions invisibles sans accès',
  (select count(*) from public.quiz_questions) = 0);
select tests.ok('quiz : corrigé invisible',
  (select count(*) from public.quiz_answer_keys) = 0);
select tests.ok('accès : has_formation_access faux sans achat',
  not public.has_formation_access((select id from public.formations where slug = 'bases-ia-commerce')));

select tests.ok('inscription : impossible de se débloquer soi-même',
  tests.refused($$insert into public.enrollments (user_id, formation_id, source)
    select '00000000-0000-0000-0000-0000000000b1', id, 'achat' from public.formations limit 1$$));
select tests.ok('achat : impossible d''écrire un achat',
  tests.refused($$insert into public.purchases (user_id, kind, formation_id, amount_cents, status)
    select '00000000-0000-0000-0000-0000000000b1', 'formation', id, 0, 'payee' from public.formations limit 1$$));
select tests.ok('quiz : impossible de s''écrire une tentative réussie',
  tests.refused($$insert into public.quiz_attempts (user_id, module_id, score_percent, passed)
    select '00000000-0000-0000-0000-0000000000b1', id, 100, true from public.modules limit 1$$));
select tests.ok('progression : refusée sur une leçon verrouillée',
  tests.refused($$insert into public.lesson_progress (user_id, lesson_id)
    select '00000000-0000-0000-0000-0000000000b1', l.id from public.lessons l
    where not l.is_preview and l.status = 'publiee' limit 1$$));
select tests.ok('progression : acceptée sur une leçon d''essai',
  not tests.refused($$insert into public.lesson_progress (user_id, lesson_id)
    select '00000000-0000-0000-0000-0000000000b1', l.id from public.lessons l
    where l.is_preview and l.status = 'publiee' limit 1$$));

select tests.ok('stockage : seuls la couverture et la vidéo d''essai sont visibles',
  (select count(*) from storage.objects where bucket_id = 'formations') = 2);
select tests.ok('stockage : l''attestation de Tom est invisible',
  (select count(*) from storage.objects where bucket_id = 'attestations') = 0);

-- Comptoir
select tests.ok('comptoir : une annonce est refusée à un stagiaire',
  tests.refused($$insert into public.posts (author_id, category, title, body)
    values ('00000000-0000-0000-0000-0000000000b1', 'annonces', 'Annonce', 'x')$$));
select tests.ok('comptoir : publier au nom d''un autre est refusé',
  tests.refused($$insert into public.posts (author_id, category, title, body)
    values ('00000000-0000-0000-0000-0000000000c1', 'questions', 'Usurpé', 'x')$$));
insert into public.posts (author_id, category, title, body, is_pinned)
  values ('00000000-0000-0000-0000-0000000000b1', 'reussites', 'J''ai mis l''IA en place', 'Bravo moi', true);
select tests.ok('comptoir : un stagiaire ne peut pas s''épingler',
  (select is_pinned from public.posts where title = 'J''ai mis l''IA en place') = false);
update public.posts set is_pinned = true where title = 'J''ai mis l''IA en place';
select tests.ok('comptoir : ni à la publication, ni en modifiant',
  (select is_pinned from public.posts where title = 'J''ai mis l''IA en place') = false);

select tests.ok('ateliers : l''atelier pilote est visible', (select count(*) from public.workshops) = 1);
select tests.ok('ateliers : réserver directement est refusé',
  tests.refused($$insert into public.workshop_bookings (workshop_id, user_id, status)
    select id, '00000000-0000-0000-0000-0000000000b1', 'confirmee' from public.workshops$$));

-- Notes personnelles
insert into public.lesson_notes (user_id, lesson_id, content)
  select '00000000-0000-0000-0000-0000000000b1', id, 'Ma note secrète' from public.lessons where is_preview and status = 'publiee' limit 1;

select tests.ok('parrainage : 1 filleul inscrit, 0 acheteur',
  (select signed_up = 1 and purchased = 0 from public.my_referral_stats()));
reset role;

-- =====================================================================
-- L'ADMIN DÉBLOQUE UNE FORMATION À LÉA (paiement en espèces)
-- =====================================================================
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000a1');

select tests.ok('admin : voit tous les profils', (select count(*) from public.profiles) = 3);
select tests.ok('admin : voit le brouillon', (select count(*) from public.formations) = 17);
select tests.ok('admin : lit le corrigé', (select count(*) from public.quiz_answer_keys) = 1);
select tests.ok('admin : NE lit PAS les notes personnelles', (select count(*) from public.lesson_notes) = 0);

insert into public.enrollments (user_id, formation_id, source, granted_by, note)
select '00000000-0000-0000-0000-0000000000b1', id, 'manuel', '00000000-0000-0000-0000-0000000000a1', 'Payé en espèces'
from public.formations where slug = 'bases-ia-commerce';

update public.posts set is_pinned = true where title = 'J''ai mis l''IA en place';
select tests.ok('admin : peut épingler', (select is_pinned from public.posts where title = 'J''ai mis l''IA en place'));

insert into public.posts (author_id, category, title, body)
  values ('00000000-0000-0000-0000-0000000000a1', 'annonces', 'Nouvel atelier', 'Vendredi !');
select tests.ok('admin : peut publier une annonce', exists (select 1 from public.posts where category = 'annonces'));

update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000c1';
select tests.ok('admin : peut changer un rôle',
  (select role from public.profiles where id = '00000000-0000-0000-0000-0000000000c1') = 'admin');
update public.profiles set role = 'stagiaire' where id = '00000000-0000-0000-0000-0000000000c1';
reset role;

-- =====================================================================
-- LÉA, FORMATION DÉBLOQUÉE
-- =====================================================================
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');

select tests.ok('accès : has_formation_access vrai après déblocage',
  public.has_formation_access((select id from public.formations where slug = 'bases-ia-commerce')));
select tests.ok('contenu : 8 leçons de la formation + l''essai publié de la formation 9',
  (select count(*) from public.lesson_contents) = 9);
select tests.ok('quiz : questions et choix visibles, corrigé toujours caché',
  (select count(*) from public.quiz_questions) = 1
  and (select count(*) from public.quiz_choices) = 1
  and (select count(*) from public.quiz_answer_keys) = 0);
select tests.ok('stockage : toutes les vidéos de la formation sont lisibles',
  (select count(*) from storage.objects where bucket_id = 'formations') = 9);
select tests.ok('stockage : un dossier au nom invalide ne fait pas planter',
  not exists (select 1 from storage.objects where name like 'pas-un-uuid/%'));
select tests.ok('notes : Léa relit sa note', (select content from public.lesson_notes) = 'Ma note secrète');

select tests.ok('questions : Léa peut poser une question sous une leçon débloquée',
  not tests.refused($$insert into public.lesson_questions (lesson_id, author_id, body)
    select l.id, '00000000-0000-0000-0000-0000000000b1', 'Comment faire ?' from public.lessons l
    join public.modules m on m.id = l.module_id join public.formations f on f.id = m.formation_id
    where f.slug = 'bases-ia-commerce' and not l.is_preview limit 1$$));
select tests.ok('questions : seul un admin répond',
  tests.refused($$insert into public.lesson_answers (question_id, author_id, body)
    select id, '00000000-0000-0000-0000-0000000000b1', 'Moi je sais' from public.lesson_questions limit 1$$));
reset role;

-- =====================================================================
-- TOM : ne voit pas ce que Léa a débloqué
-- =====================================================================
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000c1');
select tests.ok('isolation : Tom ne voit pas l''inscription de Léa', (select count(*) from public.enrollments) = 0);
select tests.ok('isolation : Tom ne voit que les leçons d''essai publiées', (select count(*) from public.lesson_contents) = 2);
select tests.ok('isolation : Tom ne voit pas la question posée sous une leçon verrouillée',
  (select count(*) from public.lesson_questions) = 0);
select tests.ok('isolation : Tom ne lit pas la note de Léa', (select count(*) from public.lesson_notes) = 0);
select tests.ok('isolation : Tom voit son attestation', (select count(*) from storage.objects where bucket_id = 'attestations') = 1);
reset role;

-- =====================================================================
-- PLACES RESTANTES : la rareté doit être exacte
-- =====================================================================
insert into public.workshop_bookings (workshop_id, user_id, status, hold_expires_at)
select w.id, u.id, s.status::public.booking_status, s.hold
from public.workshops w,
  (values ('00000000-0000-0000-0000-0000000000a1'::uuid, 'confirmee', null::timestamptz),
          ('00000000-0000-0000-0000-0000000000b1'::uuid, 'en_attente', now() + interval '20 minutes'),
          ('00000000-0000-0000-0000-0000000000c1'::uuid, 'en_attente', now() - interval '1 minute')
  ) as s(uid, status, hold)
join public.profiles u on u.id = s.uid;

set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000c1');
select tests.ok('places : 12 − 1 confirmée − 1 en attente valide = 10 (la réservation expirée ne compte pas)',
  public.workshop_seats_left((select id from public.workshops limit 1)) = 10);
reset role;

-- =====================================================================
-- ESPACE COMMUNAUTAIRE : membres, présence, niveaux, lives
-- =====================================================================
insert into public.live_sessions (title, starts_at, join_url, status) values
  ('Live publié', now() + interval '3 days', 'https://visio.exemple.fr/abc', 'publiee'),
  ('Live brouillon', now() + interval '5 days', 'https://visio.exemple.fr/def', 'brouillon');

set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000c1');
select tests.ok('membres : Tom voit les 3 cartes membres', (select count(*) from public.member_cards) = 3);
select tests.ok('membres : la carte ne montre jamais l''email',
  tests.missing_column('select email from public.member_cards'));
select tests.ok('membres : ni l''entreprise',
  tests.missing_column('select company from public.member_cards'));
select tests.ok('membres : niveau 1 (Curieux) par défaut',
  (select level_rank from public.member_cards where id = '00000000-0000-0000-0000-0000000000c1') = 1);
select tests.ok('niveau : mes points se lisent', (select points from public.my_mastery()) = 0);
select tests.ok('niveau : le calcul brut des points reste interne',
  tests.refused($$select public.mastery_points('00000000-0000-0000-0000-0000000000b1')$$));
select public.mark_seen();
select tests.ok('présence : mark_seen met à jour sa propre présence',
  (select last_seen_at is not null from public.member_cards where id = '00000000-0000-0000-0000-0000000000c1'));
update public.profiles set headline = 'Garage · Sète', bio = 'Bonjour' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set bio = 'piraté' where id = '00000000-0000-0000-0000-0000000000b1';
select tests.ok('profil : Tom écrit sa présentation',
  (select headline = 'Garage · Sète' from public.member_cards where id = '00000000-0000-0000-0000-0000000000c1'));
select tests.ok('profil : Tom ne modifie pas la présentation de Léa',
  (select bio is null from public.member_cards where id = '00000000-0000-0000-0000-0000000000b1'));
select tests.ok('lives : Tom ne voit que le live publié', (select count(*) from public.live_sessions) = 1);
insert into public.live_rsvps (live_id, user_id)
  select id, '00000000-0000-0000-0000-0000000000c1' from public.live_sessions;
select tests.ok('lives : Tom s''inscrit au live', (select count(*) from public.live_rsvps) = 1);
select tests.ok('lives : Tom n''inscrit pas quelqu''un d''autre',
  tests.refused($$insert into public.live_rsvps (live_id, user_id)
    select id, '00000000-0000-0000-0000-0000000000b1' from public.live_sessions$$));
select tests.ok('lives : un stagiaire ne crée pas de live',
  tests.refused($$insert into public.live_sessions (title, starts_at, status) values ('x', now(), 'publiee')$$));
reset role;

set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');
select tests.ok('lives : Léa ne voit pas l''inscription de Tom', (select count(*) from public.live_rsvps) = 0);
reset role;

set role anon;
select tests.ok('anonyme : aucune carte membre', tests.refused('select * from public.member_cards'));
select tests.ok('anonyme : aucun live', tests.refused('select * from public.live_sessions'));
reset role;

-- Un module validé par quiz = 1 point ; un atelier suivi = 3 points.
insert into public.quiz_questions (module_id, prompt, position)
  select m.id, 'Question ?', 1 from public.modules m
  join public.formations f on f.id = m.formation_id where f.slug = 'bases-ia-commerce' and m.position = 1;
insert into public.quiz_attempts (user_id, module_id, score_percent, passed)
  select '00000000-0000-0000-0000-0000000000b1', m.id, 100, true from public.modules m
  join public.formations f on f.id = m.formation_id where f.slug = 'bases-ia-commerce' and m.position = 1;
update public.workshop_bookings set status = 'confirmee', attended = true
  where user_id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');
select tests.ok('niveau : 1 module validé + 1 atelier suivi = 4 points', (select points from public.my_mastery()) = 4);
select tests.ok('niveau : 4 points = Praticien (rang 2)', (select rank from public.my_mastery()) = 2);
reset role;

-- =====================================================================
-- ARRIVÉES ANNONCÉES DANS LA COMMUNAUTÉ
-- =====================================================================
-- Depuis « arrivée au choix » : rien n'est publié tout seul, le membre
-- choisit d'annoncer son arrivée (announce_arrival).
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1', 'ines@test.fr',
   '{"first_name":"Inès","last_name":"Roux","company":"Fleurs du Quai"}', now());
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d2', 'marc@test.fr', '{"first_name":"Marc","last_name":"Petit"}');
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000d2';
select tests.ok('bienvenue : rien n''est publié tout seul à l''inscription',
  not exists (select 1 from public.posts where category = 'bienvenue'));

set role anon;
select tests.ok('bienvenue : un visiteur ne peut pas annoncer d''arrivée',
  tests.refused($$select public.announce_arrival()$$));
reset role;

set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000d1');
select tests.ok('bienvenue : publiée quand le membre le choisit', public.announce_arrival());
select tests.ok('bienvenue : une seule par membre, même demandée deux fois',
  public.announce_arrival()
  and (select count(*) from public.posts where author_id = '00000000-0000-0000-0000-0000000000d1') = 1);
select tests.as_user('00000000-0000-0000-0000-0000000000d2');
select public.announce_arrival();
select tests.as_user('00000000-0000-0000-0000-0000000000a1');
select tests.ok('bienvenue : pas d''arrivée pour l''équipe', not public.announce_arrival());
reset role;
select tests.ok('bienvenue : les numéros se suivent',
  (select array_agg(member_no order by member_no) from public.posts where category = 'bienvenue') = array[3, 4]);
select tests.ok('bienvenue : un mot d''accueil au prénom, différent d''une arrivée à l''autre',
  (select count(distinct replace(body, split_part(title, ' ', 1), '')) = 2
          and bool_and(body like 'Bienvenue ' || split_part(title, ' ', 1) || '%' and body not like '%{%')
     from public.posts where category = 'bienvenue'));
select tests.ok('bienvenue : ni nom complet, ni entreprise, ni email',
  not exists (select 1 from public.posts where category = 'bienvenue' and title || body ~* 'Roux|Fleurs|@'));

set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000d1');
select tests.ok('bienvenue : impossible d''en fabriquer une',
  tests.refused($$insert into public.posts (author_id, category, title, body)
    values ('00000000-0000-0000-0000-0000000000d1', 'bienvenue', 'Fausse', 'x')$$));
update public.posts set title = 'Pirate', member_no = 1 where author_id = '00000000-0000-0000-0000-0000000000d1';
select tests.ok('bienvenue : texte et numéro figés',
  (select title = 'Inès rejoint MJ FORM' and member_no = 3 from public.posts
    where author_id = '00000000-0000-0000-0000-0000000000d1'));
select tests.ok('bonjour : pas à soi-même',
  tests.refused($$insert into public.post_waves (post_id, user_id)
    select id, '00000000-0000-0000-0000-0000000000d1' from public.posts
     where author_id = '00000000-0000-0000-0000-0000000000d1'$$));
select tests.ok('bonjour : pas au nom d''un autre',
  tests.refused($$insert into public.post_waves (post_id, user_id)
    select id, '00000000-0000-0000-0000-0000000000b1' from public.posts
     where author_id = '00000000-0000-0000-0000-0000000000d2'$$));
insert into public.post_waves (post_id, user_id)
  select id, '00000000-0000-0000-0000-0000000000d1' from public.posts
   where author_id = '00000000-0000-0000-0000-0000000000d2';
select tests.ok('bonjour : à un autre membre', (select count(*) from public.post_waves) = 1);
delete from public.posts where author_id = '00000000-0000-0000-0000-0000000000d1';
select tests.ok('bienvenue : le membre peut retirer la sienne',
  not exists (select 1 from public.posts where author_id = '00000000-0000-0000-0000-0000000000d1'));
reset role;

-- =====================================================================
-- PDF JOINTS AUX MESSAGES
-- =====================================================================
-- Vrai si la base rejette la ligne (vérification ou contrainte).
create function tests.rejected(sql text) returns boolean
language plpgsql as $$
begin
  execute sql;
  return false;
exception when invalid_parameter_value or check_violation then
  return true;
end $$;
grant execute on function tests.rejected(text) to authenticated;

set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.posts (author_id, category, title, body, files) values
  ('00000000-0000-0000-0000-0000000000b1', 'questions', 'Mon devis', '',
   '[{"path":"00000000-0000-0000-0000-0000000000b1/a1b2c3.pdf","name":"Devis mariage.pdf","size":120000}]');
select tests.ok('pdf : un message peut ne contenir qu''un PDF',
  exists (select 1 from public.posts where title = 'Mon devis' and jsonb_array_length(files) = 1));
select tests.ok('pdf : pas le fichier d''un autre membre',
  tests.rejected($$insert into public.posts (author_id, category, title, body, files) values
    ('00000000-0000-0000-0000-0000000000b1', 'questions', 'x', '',
     '[{"path":"00000000-0000-0000-0000-0000000000a1/a1b2c3.pdf","name":"x.pdf","size":10}]')$$));
select tests.ok('pdf : pas un autre format',
  tests.rejected($$insert into public.posts (author_id, category, title, body, files) values
    ('00000000-0000-0000-0000-0000000000b1', 'questions', 'x', '',
     '[{"path":"00000000-0000-0000-0000-0000000000b1/a1b2c3.html","name":"x.pdf","size":10}]')$$));
select tests.ok('pdf : taille plausible exigée',
  tests.rejected($$insert into public.posts (author_id, category, title, body, files) values
    ('00000000-0000-0000-0000-0000000000b1', 'questions', 'x', '',
     '[{"path":"00000000-0000-0000-0000-0000000000b1/a1b2c3.pdf","name":"x.pdf","size":"10"}]')$$));
select tests.ok('pdf : 3 au plus',
  tests.rejected($$insert into public.post_replies (post_id, author_id, body, files)
    select id, '00000000-0000-0000-0000-0000000000b1', '',
      (select jsonb_agg(jsonb_build_object('path', '00000000-0000-0000-0000-0000000000b1/f' || i || '.pdf',
                                           'name', 'f.pdf', 'size', 10)) from generate_series(1, 4) i)
    from public.posts where title = 'Mon devis'$$));
select tests.ok('pdf : un commentaire vide sans pièce jointe est refusé',
  tests.rejected($$insert into public.post_replies (post_id, author_id, body)
    select id, '00000000-0000-0000-0000-0000000000b1', '' from public.posts where title = 'Mon devis'$$));
reset role;

-- =====================================================================
-- VISITEURS : les pages vitrine ne passent PAS par la base au nom du
-- visiteur. Le rôle anonyme ne lit rien de privé.
-- =====================================================================
select set_config('request.jwt.claims', '', false), set_config('request.jwt.claim.sub', '', false);
set role anon;
select tests.ok('visiteur : aucun contenu de leçon', tests.refused('select * from public.lesson_contents'));
select tests.ok('visiteur : aucune ressource de leçon', tests.refused('select * from public.lesson_resources'));
select tests.ok('visiteur : aucun profil', tests.refused('select * from public.profiles'));
select tests.ok('visiteur : aucun message de la communauté', tests.refused('select * from public.posts'));
select tests.ok('visiteur : aucun commentaire', tests.refused('select * from public.post_replies'));
select tests.ok('visiteur : aucun achat', tests.refused('select * from public.purchases'));
select tests.ok('visiteur : aucune réservation', tests.refused('select * from public.workshop_bookings'));
reset role;

-- =====================================================================
-- CODE DE PARRAINAGE SAISI APRÈS L'INSCRIPTION
-- =====================================================================
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000e1', 'zoe@test.fr', '{"first_name":"Zoé"}', now()),
  ('00000000-0000-0000-0000-0000000000e2', 'paul@test.fr', '{"first_name":"Paul"}', now());
update public.profiles set created_at = now() - interval '40 days' where id = '00000000-0000-0000-0000-0000000000e2';
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000e1');
select tests.ok('parrain : code inconnu refusé', public.set_my_referrer('NIMPORTE-QUOI') = 'inconnu');
select tests.ok('parrain : pas soi-même',
  public.set_my_referrer((select referral_code from public.profiles where id = '00000000-0000-0000-0000-0000000000e1')) = 'soi-meme');
update public.profiles set referred_by = '00000000-0000-0000-0000-0000000000b1' where id = '00000000-0000-0000-0000-0000000000e1';
select tests.ok('parrain : toujours impossible à changer à la main',
  (select referred_by is null from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'));
reset role;
select set_config('test.code_lea', (select referral_code from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), false);
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000e1');
select tests.ok('parrain : code d''un membre accepté', public.set_my_referrer(lower(current_setting('test.code_lea'))) = 'ok');
select tests.ok('parrain : une seule fois', public.set_my_referrer(current_setting('test.code_lea')) = 'deja');
select tests.as_user('00000000-0000-0000-0000-0000000000e2');
select tests.ok('parrain : pas après 30 jours', public.set_my_referrer(current_setting('test.code_lea')) = 'trop-tard');
reset role;
select tests.ok('parrain : enregistré pour le bon membre',
  (select referred_by = '00000000-0000-0000-0000-0000000000b1' from public.profiles where id = '00000000-0000-0000-0000-0000000000e1'));
set role anon;
select tests.ok('parrain : fermé aux visiteurs', tests.refused($$select public.set_my_referrer('X')$$));
reset role;

-- =====================================================================
-- AVIS
-- =====================================================================
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');
insert into public.avis (user_id, formation_id, prenom, metier, ville, texte, accord_publication, publie)
select '00000000-0000-0000-0000-0000000000b1', id, 'Léa', 'Boulangère', 'Sète', 'Très concret, je m’en sers chaque semaine.', true, true
from public.formations where slug = 'bases-ia-commerce';
select tests.ok('avis : un stagiaire ne publie pas le sien',
  (select not publie from public.avis where user_id = '00000000-0000-0000-0000-0000000000b1'));
select tests.ok('avis : pas pour une formation qu''on n''a pas',
  tests.refused($$insert into public.avis (user_id, formation_id, prenom, texte)
    select '00000000-0000-0000-0000-0000000000b1', id, 'Léa', 'Un avis sans avoir suivi.'
    from public.formations where slug = 'creer-son-agent-ia'$$));
select tests.ok('avis : pas au nom d''un autre',
  tests.refused($$insert into public.avis (user_id, formation_id, prenom, texte)
    select '00000000-0000-0000-0000-0000000000a1', id, 'Faux', 'Un faux avis signé par un autre.'
    from public.formations where slug = 'bases-ia-commerce'$$));
update public.avis set publie = true where user_id = '00000000-0000-0000-0000-0000000000b1';
select tests.ok('avis : toujours pas publié par son auteur',
  (select not publie from public.avis where user_id = '00000000-0000-0000-0000-0000000000b1'));
select tests.as_user('00000000-0000-0000-0000-0000000000e1');
select tests.ok('avis : invisible des autres membres', (select count(*) from public.avis) = 0);
select tests.as_user('00000000-0000-0000-0000-0000000000a1');
update public.avis set publie = true where user_id = '00000000-0000-0000-0000-0000000000b1';
select tests.ok('avis : publié par l''équipe, daté',
  (select publie and publie_le is not null from public.avis where user_id = '00000000-0000-0000-0000-0000000000b1'));
reset role;
select tests.ok('avis : jamais publié sans accord',
  tests.rejected($$insert into public.avis (formation_id, prenom, texte, accord_publication, publie)
    select id, 'X', 'Avis sans accord de publication.', false, true from public.formations limit 1$$));
set role anon;
select tests.ok('avis : fermés au rôle visiteur', tests.refused('select * from public.avis'));
reset role;

-- =====================================================================
-- ALERTES « PRÉVENEZ-MOI » : écrites par le serveur, lues par l'équipe
-- =====================================================================
insert into public.alertes (kind, formation_id, email)
select 'bientot', id, 'curieux@test.fr' from public.formations where slug = 'maitriser-claude';
select tests.ok('alertes : une seule par email et par formation',
  tests.duplicate($$insert into public.alertes (kind, formation_id, email)
    select 'bientot', id, 'CURIEUX@test.fr' from public.formations where slug = 'maitriser-claude'$$));
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');
select tests.ok('alertes : invisibles d''un membre', (select count(*) from public.alertes) = 0);
select tests.ok('alertes : un membre n''écrit pas directement',
  tests.refused($$insert into public.alertes (kind, formation_id, email)
    select 'bientot', id, 'x@test.fr' from public.formations limit 1$$));
select tests.as_user('00000000-0000-0000-0000-0000000000a1');
select tests.ok('alertes : lues par l''équipe', (select count(*) from public.alertes) = 1);
reset role;
set role anon;
select tests.ok('alertes : fermées au rôle visiteur', tests.refused('select * from public.alertes'));
reset role;

-- =====================================================================
-- ACHAT : pack, places d'atelier (jamais de surréservation), souhaits
-- =====================================================================
select tests.ok('pack : le Pack Démarrage réunit les formations 1 et 3',
  (select array_agg(f.number::int order by pf.position) from public.pack_formations pf
     join public.packs p on p.id = pf.pack_id join public.formations f on f.id = pf.formation_id
   where p.slug = 'pack-demarrage') = array[1, 3]);
insert into public.purchases (user_id, kind, pack_id, amount_cents)
select '00000000-0000-0000-0000-0000000000c1', 'pack', id, 17900 from public.packs where slug = 'pack-demarrage';
select tests.ok('pack : un achat de type pack s''enregistre', exists (select 1 from public.purchases where kind = 'pack'));
select tests.ok('pack : un achat pack sans pack est refusé',
  tests.rejected($$insert into public.purchases (user_id, kind, amount_cents) values ('00000000-0000-0000-0000-0000000000c1', 'pack', 100)$$));

-- Un atelier d'une seule place.
insert into public.workshops (slug, title, starts_at, price_cents, capacity, status)
values ('derniere-place', 'Atelier une place', now() + interval '10 days', 9900, 1, 'publie');
create temp table hold1 as
  select * from public.hold_workshop_seat((select id from public.workshops where slug = 'derniere-place'), '00000000-0000-0000-0000-0000000000b1');
select tests.ok('atelier : la première personne bloque la dernière place', (select booking_id from hold1) is not null);
select tests.ok('atelier : places restantes = 0 pendant le blocage',
  public.workshop_seats_left((select id from public.workshops where slug = 'derniere-place')) = 0);
create function pg_temp.hold_fails(p_user uuid) returns text language plpgsql as $$
begin
  perform public.hold_workshop_seat((select id from public.workshops where slug = 'derniere-place'), p_user);
  return 'ok';
exception when raise_exception then return sqlerrm;
end $$;
select tests.ok('atelier : la seconde personne trouve l''atelier complet',
  pg_temp.hold_fails('00000000-0000-0000-0000-0000000000c1') = 'complet');
-- La première abandonne : le blocage expire, la place se libère.
update public.workshop_bookings set hold_expires_at = now() - interval '1 minute' where id = (select booking_id from hold1);
select tests.ok('atelier : après expiration, la place revient',
  public.workshop_seats_left((select id from public.workshops where slug = 'derniere-place')) = 1);
create temp table hold2 as
  select * from public.hold_workshop_seat((select id from public.workshops where slug = 'derniere-place'), '00000000-0000-0000-0000-0000000000c1');
select tests.ok('atelier : la seconde personne peut alors réserver', (select booking_id from hold2) is not null);
select tests.ok('atelier : paiement de la seconde → confirmée', public.confirm_workshop_booking((select booking_id from hold2)));
select tests.ok('atelier : paiement tardif de la première → refusé, jamais de surréservation',
  not public.confirm_workshop_booking((select booking_id from hold1)));
select tests.ok('atelier : une seule réservation confirmée',
  (select count(*) from public.workshop_bookings b join public.workshops w on w.id = b.workshop_id
   where w.slug = 'derniere-place' and b.status = 'confirmee') = 1);
select tests.ok('atelier : déjà inscrite → refus',
  pg_temp.hold_fails('00000000-0000-0000-0000-0000000000c1') = 'deja-inscrit');
set role authenticated;
select tests.as_user('00000000-0000-0000-0000-0000000000b1');
select tests.ok('atelier : un membre ne bloque pas une place lui-même',
  tests.refused($$select public.hold_workshop_seat((select id from public.workshops where slug = 'derniere-place'), '00000000-0000-0000-0000-0000000000b1')$$));
select tests.ok('souhaits : invisibles d''un membre', (select count(*) from public.creneaux_souhaites) = 0);
reset role;
insert into public.creneaux_souhaites (creneau, email) values ('lundi-soir', 'a@test.fr');
select tests.ok('souhaits : un seul par email et par créneau',
  tests.duplicate($$insert into public.creneaux_souhaites (creneau, email) values ('lundi-soir', 'A@test.fr')$$));
set role anon;
select tests.ok('packs et souhaits : fermés au rôle visiteur',
  tests.refused('select * from public.packs') and tests.refused('select * from public.creneaux_souhaites'));
reset role;

-- ---------------------------------------------------------------------
-- PARRAINAGE : 10 € chacun, après 14 jours
-- ---------------------------------------------------------------------
-- p1 parraine p2 et p3 ; personne n'a encore acheté.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'p1@test.fr', '{"first_name":"Paul"}');
insert into auth.users (id, email, raw_user_meta_data)
select v.id::uuid, v.mail, jsonb_build_object('first_name', 'Filleul', 'referral_code', p.referral_code)
from (values ('00000000-0000-0000-0000-0000000000f2', 'p2@test.fr'), ('00000000-0000-0000-0000-0000000000f3', 'p3@test.fr')) v(id, mail),
     public.profiles p where p.id = '00000000-0000-0000-0000-0000000000f1';
select tests.ok('parrainage : le filleul a 10 € sur son premier achat',
  (select welcome_cents = 1000 and reward_cents = 1000 and referrer_id = '00000000-0000-0000-0000-0000000000f1' and credit_cents = 0
   from public.referral_terms('00000000-0000-0000-0000-0000000000f2')));
select tests.ok('parrainage : rien pour un membre sans parrain',
  (select welcome_cents = 0 and referrer_id is null from public.referral_terms('00000000-0000-0000-0000-0000000000f1')));
insert into public.purchases (id, user_id, kind, formation_id, amount_cents, status, paid_at, referrer_id, referral_discount_cents, referral_reward_cents)
select v.id::uuid, v.u::uuid, 'formation', (select id from public.formations limit 1), 6900, v.st::public.purchase_status, now() - v.age::interval,
       '00000000-0000-0000-0000-0000000000f1', 1000, 1000
from (values
  ('00000000-0000-0000-0000-00000000f201', '00000000-0000-0000-0000-0000000000f2', 'payee', '15 days'),
  ('00000000-0000-0000-0000-00000000f202', '00000000-0000-0000-0000-0000000000f2', 'payee', '15 days'),
  ('00000000-0000-0000-0000-00000000f301', '00000000-0000-0000-0000-0000000000f3', 'payee', '2 days')) v(id, u, st, age);
select tests.ok('parrainage : 10 € disponibles après 14 jours, 10 € en attente, un filleul compté une fois',
  (select signed_up = 2 and buyers = 2 and available_cents = 1000 and pending_cents = 1000
   from public.referral_wallet('00000000-0000-0000-0000-0000000000f1')));
select tests.ok('parrainage : plus de réduction de bienvenue au deuxième achat',
  (select welcome_cents = 0 and referrer_id is null from public.referral_terms('00000000-0000-0000-0000-0000000000f2')));
insert into public.purchases (id, user_id, kind, formation_id, amount_cents, status, paid_at, credit_used_cents)
values ('00000000-0000-0000-0000-00000000f101', '00000000-0000-0000-0000-0000000000f1', 'formation', (select id from public.formations limit 1), 6900, 'payee', now(), 1000);
select tests.ok('parrainage : la cagnotte ne sert qu''une fois',
  (select credit_cents = 0 from public.referral_terms('00000000-0000-0000-0000-0000000000f1')));
update public.purchases set status = 'remboursee' where id = '00000000-0000-0000-0000-00000000f101';
select tests.ok('parrainage : achat du parrain remboursé → sa cagnotte revient',
  (select credit_cents = 1000 from public.referral_terms('00000000-0000-0000-0000-0000000000f1')));
update public.purchases set status = 'remboursee' where user_id = '00000000-0000-0000-0000-0000000000f3';
select tests.ok('parrainage : filleul remboursé → rien pour le parrain',
  (select pending_cents = 0 and buyers = 1 from public.referral_wallet('00000000-0000-0000-0000-0000000000f1')));
update public.referral_settings set active = false;
select tests.ok('parrainage : coupé → plus de bienvenue, mais la cagnotte gagnée reste',
  (select welcome_cents = 0 from public.referral_terms('00000000-0000-0000-0000-0000000000f3'))
  and (select credit_cents = 1000 from public.referral_terms('00000000-0000-0000-0000-0000000000f1')));
update public.referral_settings set active = true;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}', false),
  set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
select tests.ok('parrainage : un membre lit sa cagnotte', (select available_cents = 1000 from public.my_referral_wallet()));
select tests.ok('parrainage : pas celle des autres',
  tests.refused($$select * from public.referral_wallet('00000000-0000-0000-0000-0000000000f2')$$)
  and tests.refused($$select * from public.referral_terms('00000000-0000-0000-0000-0000000000f1')$$));
select tests.ok('parrainage : ni les achats de ses filleuls', (select count(*) = 0 from public.purchases where referrer_id = '00000000-0000-0000-0000-0000000000f1'));
reset role;
set role anon;
select tests.ok('parrainage : fermé aux visiteurs', tests.refused('select * from public.my_referral_wallet()'));
reset role;

select 'TOUS LES TESTS PASSENT';
