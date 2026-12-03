-- =====================================================================
-- Espace MJ FORM — contenu de départ
--
-- Rejouable sans risque : chaque bloc vérifie d'abord que son contenu
-- n'existe pas déjà (par le slug). Ce fichier ne contient AUCUN
-- identifiant de connexion : le compte admin de test est créé par
-- `npm run seed`, qui lit ses identifiants dans supabase/seed.local.json
-- (fichier ignoré par git).
--
-- Les prix des formations en ligne sont à NULL : « à définir ». Une
-- formation sans prix s'affiche, mais ne peut pas être achetée.
-- =====================================================================

do $$
declare
  f uuid;
  m uuid;
begin
  -- -------------------------------------------------------------------
  -- 1. Les bases de l'IA pour votre commerce
  -- -------------------------------------------------------------------
  if not exists (select 1 from public.formations where slug = 'bases-ia-commerce') then
    insert into public.formations (slug, title, subtitle, description, is_free,
      price_online_cents, price_onsite_cents, duration_minutes, status, position)
    values ('bases-ia-commerce',
      'Les bases de l''IA pour votre commerce',
      'Comprendre, essayer, gagner du temps dès cette semaine.',
      'Ce qu''est vraiment l''IA générative, ce qu''elle sait faire pour un commerce de proximité, et vos premiers usages concrets : textes, réponses clients, idées de publications.',
      false, null, null, 180, 'publiee', 1)
    returning id into f;

    insert into public.modules (formation_id, title, description, position)
    values (f, 'Comprendre l''IA sans jargon', 'Ce qui se passe quand on parle à une IA.', 1)
    returning id into m;
    insert into public.lessons (module_id, title, summary, position, duration_minutes, is_preview) values
      (m, 'Bienvenue : ce que vous saurez faire à la fin', 'Le programme et la méthode.', 1, 5, true),
      (m, 'Ce qu''est (et n''est pas) une IA générative', null, 2, 12, false),
      (m, 'Choisir son outil : ChatGPT, Claude, Gemini', null, 3, 10, false);

    insert into public.modules (formation_id, title, description, position)
    values (f, 'Vos premiers usages au comptoir', 'Des tâches du quotidien, faites en 2 minutes.', 2)
    returning id into m;
    insert into public.lessons (module_id, title, summary, position, duration_minutes) values
      (m, 'Écrire une fiche produit qui donne envie', null, 1, 15),
      (m, 'Répondre aux avis Google avec justesse', null, 2, 12),
      (m, 'Préparer une semaine de publications', null, 3, 18);

    insert into public.modules (formation_id, title, description, position)
    values (f, 'Bien s''en servir', 'Données, limites, bonnes habitudes.', 3)
    returning id into m;
    insert into public.lessons (module_id, title, summary, position, duration_minutes) values
      (m, 'Ce qu''il ne faut jamais confier à une IA', null, 1, 10),
      (m, 'Vérifier une réponse en 30 secondes', null, 2, 8);
  end if;

  -- -------------------------------------------------------------------
  -- 2. Maîtriser Claude au quotidien
  -- -------------------------------------------------------------------
  if not exists (select 1 from public.formations where slug = 'maitriser-claude') then
    insert into public.formations (slug, title, subtitle, description, is_free,
      price_online_cents, price_onsite_cents, duration_minutes, status, position)
    values ('maitriser-claude',
      'Maîtriser Claude au quotidien',
      'Faire de Claude votre assistant de chaque jour.',
      'Projets, documents, consignes durables : installer Claude au cœur de votre organisation, pour la gestion, la communication et la relation client.',
      false, null, null, 240, 'publiee', 2)
    returning id into f;

    insert into public.modules (formation_id, title, position)
    values (f, 'Prendre Claude en main', 1) returning id into m;
    insert into public.lessons (module_id, title, position, duration_minutes, is_preview) values
      (m, 'Votre espace de travail Claude', 1, 8, true),
      (m, 'Écrire une consigne qui marche du premier coup', 2, 15, false);

    insert into public.modules (formation_id, title, position)
    values (f, 'Travailler avec vos documents', 2) returning id into m;
    insert into public.lessons (module_id, title, position, duration_minutes) values
      (m, 'Analyser un devis, une facture, un contrat', 1, 14),
      (m, 'Les Projets : une mémoire pour votre commerce', 2, 16);

    insert into public.modules (formation_id, title, position)
    values (f, 'Des routines qui tournent seules', 3) returning id into m;
    insert into public.lessons (module_id, title, position, duration_minutes) values
      (m, 'Vos modèles de messages réutilisables', 1, 12),
      (m, 'Le point hebdo de votre activité en 5 minutes', 2, 15);
  end if;

  -- -------------------------------------------------------------------
  -- 3. Créer vos propres agents IA
  -- -------------------------------------------------------------------
  if not exists (select 1 from public.formations where slug = 'creer-agents-ia') then
    insert into public.formations (slug, title, subtitle, description, is_free,
      price_online_cents, price_onsite_cents, duration_minutes, status, position)
    values ('creer-agents-ia',
      'Créer vos propres agents IA',
      'Des assistants qui travaillent pour vous, même quand vous servez.',
      'Concevoir un agent IA adapté à votre commerce : prise de rendez-vous, réponses aux questions fréquentes, suivi des commandes. Sans être développeur.',
      false, null, null, 300, 'publiee', 3)
    returning id into f;

    insert into public.modules (formation_id, title, position)
    values (f, 'Qu''est-ce qu''un agent ?', 1) returning id into m;
    insert into public.lessons (module_id, title, position, duration_minutes, is_preview) values
      (m, 'D''un assistant à un agent : ce qui change', 1, 10, true),
      (m, 'Trouver la bonne tâche à confier', 2, 14, false);

    insert into public.modules (formation_id, title, position)
    values (f, 'Construire votre premier agent', 2) returning id into m;
    insert into public.lessons (module_id, title, position, duration_minutes) values
      (m, 'Lui donner un rôle et des règles', 1, 18),
      (m, 'Le brancher à vos outils', 2, 22),
      (m, 'Le tester avant de le lâcher', 3, 15);
  end if;

  -- -------------------------------------------------------------------
  -- Atelier pilote en présentiel — vendredi 4 décembre 2026, 19 h, Sète
  -- -------------------------------------------------------------------
  if not exists (select 1 from public.workshops where slug = 'ia-ventes-des-fetes-2026-12-04') then
    insert into public.workshops (slug, title, theme, description, starts_at,
      duration_minutes, location_name, address, price_cents, capacity, status, formation_id)
    values ('ia-ventes-des-fetes-2026-12-04',
      'L''IA pour booster vos ventes des fêtes',
      'Ventes de fin d''année',
      'Un atelier pratique en petit groupe : vous repartez avec vos fiches produits, vos publications et vos messages clients des fêtes, prêts à servir.',
      timestamptz '2026-12-04 19:00:00 Europe/Paris',
      150, 'Sète', null, 4900, 12, 'publie',
      (select id from public.formations where slug = 'bases-ia-commerce'));
  end if;
end $$;
