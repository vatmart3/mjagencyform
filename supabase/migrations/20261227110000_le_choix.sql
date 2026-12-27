-- =====================================================================
-- Le choix : 3 formations mises en avant, une accroche, des résultats
-- =====================================================================
-- Le titre et le slug ne changent pas (Stripe s'en sert). On AJOUTE :
--   en_avant  : formation présentée en grand dans le catalogue (réglable
--               dans le back-office) ; les autres vont dans « Bientôt » ;
--   accroche  : le problème réglé, affiché en grand au-dessus du titre ;
--   resultats : ce que la personne repart avec (3 courtes lignes), à la
--               place des étiquettes « Demander, Contextualiser… ».

alter table public.formations
  add column en_avant  boolean not null default false,
  add column accroche  text check (char_length(accroche) <= 160),
  add column resultats text[] not null default '{}'
    check (cardinality(resultats) <= 6);

update public.formations set
  en_avant  = true,
  accroche  = 'Obtenez enfin de vraies bonnes réponses de l’IA',
  resultats = array['10 demandes prêtes à copier', 'Votre IA réglée', 'Une méthode simple']
where slug = 'bases-ia-pour-de-vrai';

update public.formations set
  en_avant  = true,
  accroche  = 'Vos devis, vos mails et vos posts, sans y passer la soirée',
  resultats = array['Un devis préparé', 'Un mois de posts', 'Vos 3 priorités']
where slug = 'bases-ia-commerce';

update public.formations set
  en_avant  = true,
  accroche  = 'Un assistant qui répond aux questions pendant que vous servez',
  resultats = array['Votre assistant construit', 'Testé avant usage', 'Un plan sur 30 jours']
where slug = 'creer-son-agent-ia';

-- =====================================================================
-- « Prévenez-moi » : demandes d'alerte
-- =====================================================================
-- Deux usages, une table :
--   'bientot'   : une formation du bloc « Bientôt » (prévenir quand elle
--                 est prête) ;
--   'ouverture' : une formation prête mais dont l'achat en ligne n'est pas
--                 encore ouvert (prévenir à l'ouverture).
-- Le formulaire est ouvert aux visiteurs : l'écriture passe par le
-- serveur (clé serveur), jamais directement depuis le navigateur. Le
-- consentement est obligatoire et daté.

create table public.alertes (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('bientot', 'ouverture')),
  formation_id  uuid not null references public.formations (id) on delete cascade,
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  user_id       uuid references public.profiles (id) on delete set null,
  consentement_le timestamptz not null default now(),
  -- Rempli quand l'équipe a envoyé l'email d'ouverture.
  prevenu_le    timestamptz,
  created_at    timestamptz not null default now()
);

create unique index alertes_unique_idx on public.alertes (kind, formation_id, lower(email));
create index alertes_formation_idx on public.alertes (formation_id, created_at desc);

alter table public.alertes enable row level security;

-- Lecture et suivi par l'équipe uniquement.
create policy "alertes : équipe"
  on public.alertes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

revoke all on public.alertes from anon;
