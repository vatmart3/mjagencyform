-- Généré par scripts/catalogue-vers-sql.mjs depuis supabase/contenu/catalogue.json. Ne pas modifier à la main.
-- 16 formations ; 92 leçons décrites ici, plus celles de la formation 9.
do $do$
declare
  cat jsonb := $mj$[{"n":1,"slug":"bases-ia-pour-de-vrai","title":"Les bases de l'IA, pour de vrai","subtitle":"Comprendre ce qu'est une IA, choisir son outil et lui parler avec méthode.","track":"socle","level":"Débutant","reflexes":["Demander","Vérifier"],"minutes":180,"next":2,"keep":false,"lessons":["Bienvenue","C'est quoi une IA ?","Choisir son outil","La méthode RECETTE","Dialoguer et relancer","Vérifier une réponse","Atelier : vos 10 prompts"],"mins":[26,26,26,26,26,25,25]},{"n":2,"slug":"ia-responsable","title":"IA responsable : données, sécurité, droit","subtitle":"Utiliser l'IA sans exposer vos données, vos clients ni votre responsabilité.","track":"socle","level":"Tous niveaux","reflexes":["Protéger","Vérifier"],"minutes":120,"next":3,"keep":false,"lessons":["Bienvenue","Ce que devient ce que vous tapez","Ce qu'on ne donne jamais à une IA","RGPD et AI Act pour les pros","Reconnaître les arnaques à l'IA","Droits sur les textes et les images","Atelier : votre charte IA"],"mins":[18,17,17,17,17,17,17]},{"n":3,"slug":"bases-ia-commerce","title":"L'IA au quotidien dans votre entreprise","subtitle":"Repérer où part votre temps et le reprendre, tâche après tâche.","track":"pro","level":"Niveau 1","reflexes":["Demander","Contextualiser","Réutiliser"],"minutes":180,"next":4,"keep":false,"lessons":["Bienvenue","Cartographier son temps","Les 6 usages qui rapportent","Atelier : le mail difficile","Atelier : le devis","Atelier : un mois de posts","Calculer son gain","Vos 3 priorités"],"mins":[23,23,23,23,22,22,22,22]},{"n":4,"slug":"maitriser-claude","title":"Maîtriser Claude au quotidien","subtitle":"Faire de Claude votre assistant de chaque jour.","track":"pro","level":"Niveau 2","reflexes":["Contextualiser","Réutiliser"],"minutes":240,"next":5,"keep":false,"lessons":["Bienvenue et prise en main","Projets et instructions","Travailler sur ses documents","Produire des livrables","Connecter mail, agenda et Drive","Atelier : vos 3 projets métier"],"mins":[40,40,40,40,40,40]},{"n":5,"slug":"ecrire-communiquer-ia","title":"Écrire et communiquer avec l'IA","subtitle":"Des messages justes, dans votre ton, pour vos clients et votre équipe.","track":"pro","level":"Niveau 1-2","reflexes":["Demander","Réutiliser"],"minutes":180,"next":6,"keep":false,"lessons":["Bienvenue","Votre ton de marque","Mails et courriers","Répondre aux avis","Prises de parole","Traduire et adapter"],"mins":[30,30,30,30,30,30]},{"n":6,"slug":"marketing-visibilite-ia","title":"Marketing et visibilité avec l'IA","subtitle":"Être vu, localement et en ligne, sans y passer vos soirées.","track":"pro","level":"Niveau 2","reflexes":["Contextualiser","Réutiliser","Vérifier"],"minutes":240,"next":7,"keep":false,"lessons":["Bienvenue","Stratégie express","Contenus réseaux","Visuels avec l'IA","Fiche Google et visibilité locale","Site et référencement","Mesurer ses résultats"],"mins":[35,35,34,34,34,34,34]},{"n":7,"slug":"gestion-administratif-chiffres","title":"Gestion, administratif et chiffres","subtitle":"Tableaux, factures, relances et chiffres : la partie que personne n'aime, allégée.","track":"pro","level":"Niveau 2","reflexes":["Contextualiser","Vérifier"],"minutes":180,"next":8,"keep":false,"lessons":["Bienvenue","Excel et tableaux avec l'IA","Préparer sa compta","Facturation et relances","Analyser ses chiffres","Documents administratifs"],"mins":[30,30,30,30,30,30]},{"n":8,"slug":"manager-organiser-equipe","title":"Manager et organiser son équipe","subtitle":"Recruter, intégrer, organiser : l'IA au service de votre équipe.","track":"pro","level":"Niveau 2","reflexes":["Réutiliser","Protéger"],"minutes":180,"next":9,"keep":false,"lessons":["Bienvenue","Recruter","Intégrer un nouveau","Réunions et comptes rendus","Écrire ses procédures","Planning et priorités"],"mins":[30,30,30,30,30,30]},{"n":9,"slug":"creer-son-agent-ia","title":"Créer vos propres agents IA","subtitle":"Construire, tester et faire vivre l'assistant IA de votre commerce.","track":"pro","level":"Niveau 2","reflexes":["Contextualiser","Vérifier","Réutiliser"],"minutes":180,"next":10,"keep":true,"lessons":[],"mins":[]},{"n":10,"slug":"automatiser-son-activite","title":"Automatiser son activité","subtitle":"Brancher l'IA à vos mails, formulaires et tableaux pour que ça tourne seul.","track":"pro","level":"Niveau 3","reflexes":["Automatiser","Protéger"],"minutes":240,"next":11,"keep":false,"lessons":["Bienvenue","Penser automatisation","Choisir son outil","Atelier : mail → tableau","Atelier : formulaire → devis","Atelier : avis → alerte","Sécuriser ses automatisations"],"mins":[35,35,34,34,34,34,34]},{"n":11,"slug":"solution-ia-sans-coder","title":"Créer sa solution IA sans coder","subtitle":"Du besoin à l'outil en ligne, sans écrire une ligne de code.","track":"pro","level":"Niveau 3","reflexes":["Automatiser","Réutiliser"],"minutes":360,"next":null,"keep":false,"lessons":["Bienvenue","Le besoin en cahier des charges","Les outils no-code","Atelier : construire l'outil","Mettre en ligne et partager","Limites et sécurité"],"mins":[60,60,60,60,60,60]},{"n":12,"slug":"premiers-pas-telephone","title":"Premiers pas avec l'IA sur son téléphone","subtitle":"Installer une IA, lui parler, lui montrer une photo : en douceur.","track":"perso","level":"Débutant","reflexes":["Demander","Protéger"],"minutes":120,"next":13,"keep":false,"lessons":["Bienvenue","Installer et parler à l'IA","Questions du quotidien","Photographier et comprendre","Les bons réflexes"],"mins":[24,24,24,24,24]},{"n":13,"slug":"organiser-sa-vie-ia","title":"Organiser sa vie avec l'IA","subtitle":"Budget, repas, planning, voyages : moins de charge mentale.","track":"perso","level":"Niveau 1","reflexes":["Demander","Réutiliser"],"minutes":180,"next":14,"keep":false,"lessons":["Bienvenue","Budget","Repas et courses","Planning familial","Voyages","Événements"],"mins":[30,30,30,30,30,30]},{"n":14,"slug":"paperasse-demarches","title":"Paperasse et démarches","subtitle":"Comprendre un courrier, y répondre, comparer une offre, sans se faire avoir.","track":"perso","level":"Niveau 1","reflexes":["Vérifier","Protéger"],"minutes":120,"next":15,"keep":false,"lessons":["Bienvenue","Comprendre un courrier","Rédiger ses courriers","Comparer contrats et offres","Limites et faux sites"],"mins":[24,24,24,24,24]},{"n":15,"slug":"apprendre-creer-transmettre","title":"Apprendre, créer, transmettre","subtitle":"Apprendre à tout âge, aider aux devoirs, créer et garder la mémoire de la famille.","track":"perso","level":"Niveau 1-2","reflexes":["Demander","Contextualiser"],"minutes":180,"next":16,"keep":false,"lessons":["Bienvenue","Apprendre avec l'IA","Accompagner les devoirs","Créer","Mémoire familiale"],"mins":[36,36,36,36,36]},{"n":16,"slug":"se-proteger-ere-ia","title":"Se protéger à l'ère de l'IA","subtitle":"Repérer les arnaques, protéger ses données et ses proches.","track":"perso","level":"Tous niveaux","reflexes":["Protéger","Vérifier"],"minutes":120,"next":null,"keep":false,"lessons":["Bienvenue","Les arnaques nouvelle génération","Protéger ses données et ses photos","Les enfants et l'IA","Que faire si on s'est fait avoir"],"mins":[24,24,24,24,24]}]$mj$::jsonb;
  c jsonb;
  f uuid;
  m uuid;
  l uuid;
  ids uuid[];
  titles text[];
  mins integer[];
  i integer;
  n integer;
  total integer;
begin
  if exists (select 1 from public.formations where number = 16) then
    return;
  end if;

  -- L'ancienne version de « Créer vos propres agents IA » (5 leçons de
  -- programme, sans contenu) laisse la place à la formation 9 : elle
  -- repasse en brouillon, sans rien supprimer.
  update public.formations set status = 'brouillon', number = null, track = null, position = 99
  where slug = 'creer-agents-ia';

  for c in select value from jsonb_array_elements(cat) loop
    -- Formation : retrouvée par son slug (achats et progression gardés), sinon créée.
    f := (select id from public.formations where slug = c->>'slug');
    if f is null then
      insert into public.formations (slug, title, status, position)
      values (c->>'slug', c->>'title', 'publiee', (c->>'n')::int)
      returning id into f;
    end if;
    update public.formations set
      title = c->>'title',
      subtitle = c->>'subtitle',
      track = c->>'track',
      number = (c->>'n')::int,
      level = c->>'level',
      reflexes = array(select jsonb_array_elements_text(c->'reflexes')),
      duration_minutes = (c->>'minutes')::int,
      position = (c->>'n')::int,
      status = 'publiee',
      description = case when (c->>'keep')::boolean then description else null end
    where id = f;

    select array_agg(x.id order by mo.position, x.position) into ids
    from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
    total := (c->>'minutes')::int;

    if (c->>'keep')::boolean then
      -- Leçons conservées (formation 9) : durées provisoires, leçon d'essai, publiées.
      n := coalesce(cardinality(ids), 0);
      for i in 1 .. n loop
        update public.lessons set
          duration_minutes = coalesce(duration_minutes, total / n + case when i <= total % n then 1 else 0 end),
          is_preview = (i = 1),
          status = 'publiee'
        where id = ids[i];
      end loop;
      continue;
    end if;

    -- Autres formations : un seul module, leçons renommées sur place puis complétées, en brouillon.
    titles := array(select jsonb_array_elements_text(c->'lessons'));
    mins := array(select (jsonb_array_elements_text(c->'mins'))::int);
    m := (select id from public.modules where formation_id = f order by position limit 1);
    if m is null then
      insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
    end if;
    update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
    update public.lessons set module_id = m where id = any(coalesce(ids, '{}'));
    delete from public.modules where formation_id = f and id <> m;
    for i in 1 .. cardinality(titles) loop
      if i <= coalesce(cardinality(ids), 0) then
        l := ids[i];
        update public.lessons set title = titles[i], position = i, duration_minutes = mins[i], summary = null,
          is_preview = (i = 1), status = 'brouillon', has_video = false, has_slides = false
        where id = l;
      else
        insert into public.lessons (module_id, title, position, duration_minutes, is_preview, status)
        values (m, titles[i], i, mins[i], i = 1, 'brouillon')
        returning id into l;
      end if;
      insert into public.lesson_contents (lesson_id) values (l) on conflict (lesson_id) do nothing;
    end loop;
    if coalesce(cardinality(ids), 0) > cardinality(titles) then
      delete from public.lessons where id = any(ids[cardinality(titles) + 1 :]);
    end if;
  end loop;

  -- Formation conseillée ensuite (écran « Formation terminée »).
  for c in select value from jsonb_array_elements(cat) loop
    update public.formations
    set next_formation_id = (select id from public.formations where number = (c->>'next')::int)
    where number = (c->>'n')::int;
  end loop;
end
$do$;
