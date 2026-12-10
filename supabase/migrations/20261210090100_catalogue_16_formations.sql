-- Généré par scripts/catalogue-vers-sql.mjs depuis supabase/contenu/catalogue.json. Ne pas modifier à la main.
-- 16 formations ; 92 leçons décrites ici, plus celles de la formation 9.
do $do$
declare
  f uuid;
  m uuid;
  l uuid;
  ids uuid[];
  titles text[];
  mins integer[];
  i integer;
  n integer;
begin
  if exists (select 1 from public.formations where number = 16) then
    return;
  end if;

  -- L'ancienne version de « Créer vos propres agents IA » (5 leçons de
  -- programme, sans contenu) laisse la place à la formation 9 : elle
  -- repasse en brouillon, sans rien supprimer.
  update public.formations set status = 'brouillon', number = null, track = null, position = 99
  where slug = 'creer-agents-ia';

  -- 1. Les bases de l'IA, pour de vrai
  f := (select id from public.formations where slug = $mj$bases-ia-pour-de-vrai$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$bases-ia-pour-de-vrai$mj$, $mj$Les bases de l'IA, pour de vrai$mj$, 'publiee', 1)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Les bases de l'IA, pour de vrai$mj$,
    subtitle = $mj$Comprendre ce qu'est une IA, choisir son outil et lui parler avec méthode.$mj$,
    track = $mj$socle$mj$,
    number = 1,
    level = $mj$Débutant$mj$,
    reflexes = array[$mj$Demander$mj$, $mj$Vérifier$mj$]::text[],
    duration_minutes = 180,
    position = 1,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$C'est quoi une IA ?$mj$, $mj$Choisir son outil$mj$, $mj$La méthode RECETTE$mj$, $mj$Dialoguer et relancer$mj$, $mj$Vérifier une réponse$mj$, $mj$Atelier : vos 10 prompts$mj$]::text[];
  mins := array[26, 26, 26, 26, 26, 25, 25];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 2. IA responsable : données, sécurité, droit
  f := (select id from public.formations where slug = $mj$ia-responsable$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$ia-responsable$mj$, $mj$IA responsable : données, sécurité, droit$mj$, 'publiee', 2)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$IA responsable : données, sécurité, droit$mj$,
    subtitle = $mj$Utiliser l'IA sans exposer vos données, vos clients ni votre responsabilité.$mj$,
    track = $mj$socle$mj$,
    number = 2,
    level = $mj$Tous niveaux$mj$,
    reflexes = array[$mj$Protéger$mj$, $mj$Vérifier$mj$]::text[],
    duration_minutes = 120,
    position = 2,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Ce que devient ce que vous tapez$mj$, $mj$Ce qu'on ne donne jamais à une IA$mj$, $mj$RGPD et AI Act pour les pros$mj$, $mj$Reconnaître les arnaques à l'IA$mj$, $mj$Droits sur les textes et les images$mj$, $mj$Atelier : votre charte IA$mj$]::text[];
  mins := array[18, 17, 17, 17, 17, 17, 17];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 3. L'IA au quotidien dans votre entreprise
  f := (select id from public.formations where slug = $mj$bases-ia-commerce$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$bases-ia-commerce$mj$, $mj$L'IA au quotidien dans votre entreprise$mj$, 'publiee', 3)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$L'IA au quotidien dans votre entreprise$mj$,
    subtitle = $mj$Repérer où part votre temps et le reprendre, tâche après tâche.$mj$,
    track = $mj$pro$mj$,
    number = 3,
    level = $mj$Niveau 1$mj$,
    reflexes = array[$mj$Demander$mj$, $mj$Contextualiser$mj$, $mj$Réutiliser$mj$]::text[],
    duration_minutes = 180,
    position = 3,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Cartographier son temps$mj$, $mj$Les 6 usages qui rapportent$mj$, $mj$Atelier : le mail difficile$mj$, $mj$Atelier : le devis$mj$, $mj$Atelier : un mois de posts$mj$, $mj$Calculer son gain$mj$, $mj$Vos 3 priorités$mj$]::text[];
  mins := array[23, 23, 23, 23, 22, 22, 22, 22];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 4. Maîtriser Claude au quotidien
  f := (select id from public.formations where slug = $mj$maitriser-claude$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$maitriser-claude$mj$, $mj$Maîtriser Claude au quotidien$mj$, 'publiee', 4)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Maîtriser Claude au quotidien$mj$,
    subtitle = $mj$Faire de Claude votre assistant de chaque jour.$mj$,
    track = $mj$pro$mj$,
    number = 4,
    level = $mj$Niveau 2$mj$,
    reflexes = array[$mj$Contextualiser$mj$, $mj$Réutiliser$mj$]::text[],
    duration_minutes = 240,
    position = 4,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue et prise en main$mj$, $mj$Projets et instructions$mj$, $mj$Travailler sur ses documents$mj$, $mj$Produire des livrables$mj$, $mj$Connecter mail, agenda et Drive$mj$, $mj$Atelier : vos 3 projets métier$mj$]::text[];
  mins := array[40, 40, 40, 40, 40, 40];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 5. Écrire et communiquer avec l'IA
  f := (select id from public.formations where slug = $mj$ecrire-communiquer-ia$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$ecrire-communiquer-ia$mj$, $mj$Écrire et communiquer avec l'IA$mj$, 'publiee', 5)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Écrire et communiquer avec l'IA$mj$,
    subtitle = $mj$Des messages justes, dans votre ton, pour vos clients et votre équipe.$mj$,
    track = $mj$pro$mj$,
    number = 5,
    level = $mj$Niveau 1-2$mj$,
    reflexes = array[$mj$Demander$mj$, $mj$Réutiliser$mj$]::text[],
    duration_minutes = 180,
    position = 5,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Votre ton de marque$mj$, $mj$Mails et courriers$mj$, $mj$Répondre aux avis$mj$, $mj$Prises de parole$mj$, $mj$Traduire et adapter$mj$]::text[];
  mins := array[30, 30, 30, 30, 30, 30];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 6. Marketing et visibilité avec l'IA
  f := (select id from public.formations where slug = $mj$marketing-visibilite-ia$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$marketing-visibilite-ia$mj$, $mj$Marketing et visibilité avec l'IA$mj$, 'publiee', 6)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Marketing et visibilité avec l'IA$mj$,
    subtitle = $mj$Être vu, localement et en ligne, sans y passer vos soirées.$mj$,
    track = $mj$pro$mj$,
    number = 6,
    level = $mj$Niveau 2$mj$,
    reflexes = array[$mj$Contextualiser$mj$, $mj$Réutiliser$mj$, $mj$Vérifier$mj$]::text[],
    duration_minutes = 240,
    position = 6,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Stratégie express$mj$, $mj$Contenus réseaux$mj$, $mj$Visuels avec l'IA$mj$, $mj$Fiche Google et visibilité locale$mj$, $mj$Site et référencement$mj$, $mj$Mesurer ses résultats$mj$]::text[];
  mins := array[35, 35, 34, 34, 34, 34, 34];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 7. Gestion, administratif et chiffres
  f := (select id from public.formations where slug = $mj$gestion-administratif-chiffres$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$gestion-administratif-chiffres$mj$, $mj$Gestion, administratif et chiffres$mj$, 'publiee', 7)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Gestion, administratif et chiffres$mj$,
    subtitle = $mj$Tableaux, factures, relances et chiffres : la partie que personne n'aime, allégée.$mj$,
    track = $mj$pro$mj$,
    number = 7,
    level = $mj$Niveau 2$mj$,
    reflexes = array[$mj$Contextualiser$mj$, $mj$Vérifier$mj$]::text[],
    duration_minutes = 180,
    position = 7,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Excel et tableaux avec l'IA$mj$, $mj$Préparer sa compta$mj$, $mj$Facturation et relances$mj$, $mj$Analyser ses chiffres$mj$, $mj$Documents administratifs$mj$]::text[];
  mins := array[30, 30, 30, 30, 30, 30];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 8. Manager et organiser son équipe
  f := (select id from public.formations where slug = $mj$manager-organiser-equipe$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$manager-organiser-equipe$mj$, $mj$Manager et organiser son équipe$mj$, 'publiee', 8)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Manager et organiser son équipe$mj$,
    subtitle = $mj$Recruter, intégrer, organiser : l'IA au service de votre équipe.$mj$,
    track = $mj$pro$mj$,
    number = 8,
    level = $mj$Niveau 2$mj$,
    reflexes = array[$mj$Réutiliser$mj$, $mj$Protéger$mj$]::text[],
    duration_minutes = 180,
    position = 8,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Recruter$mj$, $mj$Intégrer un nouveau$mj$, $mj$Réunions et comptes rendus$mj$, $mj$Écrire ses procédures$mj$, $mj$Planning et priorités$mj$]::text[];
  mins := array[30, 30, 30, 30, 30, 30];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 9. Créer vos propres agents IA
  f := (select id from public.formations where slug = $mj$creer-son-agent-ia$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$creer-son-agent-ia$mj$, $mj$Créer vos propres agents IA$mj$, 'publiee', 9)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Créer vos propres agents IA$mj$,
    subtitle = $mj$Construire, tester et faire vivre l'assistant IA de votre commerce.$mj$,
    track = $mj$pro$mj$,
    number = 9,
    level = $mj$Niveau 2$mj$,
    reflexes = array[$mj$Contextualiser$mj$, $mj$Vérifier$mj$, $mj$Réutiliser$mj$]::text[],
    duration_minutes = 180,
    position = 9,
    status = 'publiee'
  where id = f;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
  n := coalesce(cardinality(ids), 0);
  for i in 1 .. n loop
    update public.lessons set
      duration_minutes = coalesce(duration_minutes, 180 / n + case when i <= 180 % n then 1 else 0 end),
      is_preview = (i = 1),
      status = 'publiee'
    where id = ids[i];
  end loop;
  -- 10. Automatiser son activité
  f := (select id from public.formations where slug = $mj$automatiser-son-activite$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$automatiser-son-activite$mj$, $mj$Automatiser son activité$mj$, 'publiee', 10)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Automatiser son activité$mj$,
    subtitle = $mj$Brancher l'IA à vos mails, formulaires et tableaux pour que ça tourne seul.$mj$,
    track = $mj$pro$mj$,
    number = 10,
    level = $mj$Niveau 3$mj$,
    reflexes = array[$mj$Automatiser$mj$, $mj$Protéger$mj$]::text[],
    duration_minutes = 240,
    position = 10,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Penser automatisation$mj$, $mj$Choisir son outil$mj$, $mj$Atelier : mail → tableau$mj$, $mj$Atelier : formulaire → devis$mj$, $mj$Atelier : avis → alerte$mj$, $mj$Sécuriser ses automatisations$mj$]::text[];
  mins := array[35, 35, 34, 34, 34, 34, 34];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 11. Créer sa solution IA sans coder
  f := (select id from public.formations where slug = $mj$solution-ia-sans-coder$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$solution-ia-sans-coder$mj$, $mj$Créer sa solution IA sans coder$mj$, 'publiee', 11)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Créer sa solution IA sans coder$mj$,
    subtitle = $mj$Du besoin à l'outil en ligne, sans écrire une ligne de code.$mj$,
    track = $mj$pro$mj$,
    number = 11,
    level = $mj$Niveau 3$mj$,
    reflexes = array[$mj$Automatiser$mj$, $mj$Réutiliser$mj$]::text[],
    duration_minutes = 360,
    position = 11,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Le besoin en cahier des charges$mj$, $mj$Les outils no-code$mj$, $mj$Atelier : construire l'outil$mj$, $mj$Mettre en ligne et partager$mj$, $mj$Limites et sécurité$mj$]::text[];
  mins := array[60, 60, 60, 60, 60, 60];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 12. Premiers pas avec l'IA sur son téléphone
  f := (select id from public.formations where slug = $mj$premiers-pas-telephone$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$premiers-pas-telephone$mj$, $mj$Premiers pas avec l'IA sur son téléphone$mj$, 'publiee', 12)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Premiers pas avec l'IA sur son téléphone$mj$,
    subtitle = $mj$Installer une IA, lui parler, lui montrer une photo : en douceur.$mj$,
    track = $mj$perso$mj$,
    number = 12,
    level = $mj$Débutant$mj$,
    reflexes = array[$mj$Demander$mj$, $mj$Protéger$mj$]::text[],
    duration_minutes = 120,
    position = 12,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Installer et parler à l'IA$mj$, $mj$Questions du quotidien$mj$, $mj$Photographier et comprendre$mj$, $mj$Les bons réflexes$mj$]::text[];
  mins := array[24, 24, 24, 24, 24];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 13. Organiser sa vie avec l'IA
  f := (select id from public.formations where slug = $mj$organiser-sa-vie-ia$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$organiser-sa-vie-ia$mj$, $mj$Organiser sa vie avec l'IA$mj$, 'publiee', 13)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Organiser sa vie avec l'IA$mj$,
    subtitle = $mj$Budget, repas, planning, voyages : moins de charge mentale.$mj$,
    track = $mj$perso$mj$,
    number = 13,
    level = $mj$Niveau 1$mj$,
    reflexes = array[$mj$Demander$mj$, $mj$Réutiliser$mj$]::text[],
    duration_minutes = 180,
    position = 13,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Budget$mj$, $mj$Repas et courses$mj$, $mj$Planning familial$mj$, $mj$Voyages$mj$, $mj$Événements$mj$]::text[];
  mins := array[30, 30, 30, 30, 30, 30];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 14. Paperasse et démarches
  f := (select id from public.formations where slug = $mj$paperasse-demarches$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$paperasse-demarches$mj$, $mj$Paperasse et démarches$mj$, 'publiee', 14)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Paperasse et démarches$mj$,
    subtitle = $mj$Comprendre un courrier, y répondre, comparer une offre, sans se faire avoir.$mj$,
    track = $mj$perso$mj$,
    number = 14,
    level = $mj$Niveau 1$mj$,
    reflexes = array[$mj$Vérifier$mj$, $mj$Protéger$mj$]::text[],
    duration_minutes = 120,
    position = 14,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Comprendre un courrier$mj$, $mj$Rédiger ses courriers$mj$, $mj$Comparer contrats et offres$mj$, $mj$Limites et faux sites$mj$]::text[];
  mins := array[24, 24, 24, 24, 24];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 15. Apprendre, créer, transmettre
  f := (select id from public.formations where slug = $mj$apprendre-creer-transmettre$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$apprendre-creer-transmettre$mj$, $mj$Apprendre, créer, transmettre$mj$, 'publiee', 15)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Apprendre, créer, transmettre$mj$,
    subtitle = $mj$Apprendre à tout âge, aider aux devoirs, créer et garder la mémoire de la famille.$mj$,
    track = $mj$perso$mj$,
    number = 15,
    level = $mj$Niveau 1-2$mj$,
    reflexes = array[$mj$Demander$mj$, $mj$Contextualiser$mj$]::text[],
    duration_minutes = 180,
    position = 15,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Apprendre avec l'IA$mj$, $mj$Accompagner les devoirs$mj$, $mj$Créer$mj$, $mj$Mémoire familiale$mj$]::text[];
  mins := array[36, 36, 36, 36, 36];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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
  -- 16. Se protéger à l'ère de l'IA
  f := (select id from public.formations where slug = $mj$se-proteger-ere-ia$mj$);
  if f is null then
    insert into public.formations (slug, title, status, position)
    values ($mj$se-proteger-ere-ia$mj$, $mj$Se protéger à l'ère de l'IA$mj$, 'publiee', 16)
    returning id into f;
  end if;
  update public.formations set
    title = $mj$Se protéger à l'ère de l'IA$mj$,
    subtitle = $mj$Repérer les arnaques, protéger ses données et ses proches.$mj$,
    track = $mj$perso$mj$,
    number = 16,
    level = $mj$Tous niveaux$mj$,
    reflexes = array[$mj$Protéger$mj$, $mj$Vérifier$mj$]::text[],
    duration_minutes = 120,
    position = 16,
    status = 'publiee',
    description = null
  where id = f;
  titles := array[$mj$Bienvenue$mj$, $mj$Les arnaques nouvelle génération$mj$, $mj$Protéger ses données et ses photos$mj$, $mj$Les enfants et l'IA$mj$, $mj$Que faire si on s'est fait avoir$mj$]::text[];
  mins := array[24, 24, 24, 24, 24];
  m := (select id from public.modules where formation_id = f order by position limit 1);
  if m is null then
    insert into public.modules (formation_id, title, position) values (f, 'Leçons', 1) returning id into m;
  end if;
  update public.modules set title = 'Leçons', description = null, position = 1 where id = m;
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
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

  -- Formation conseillée ensuite (écran « Formation terminée »).
  update public.formations set next_formation_id = (select id from public.formations where number = 2) where number = 1;
  update public.formations set next_formation_id = (select id from public.formations where number = 3) where number = 2;
  update public.formations set next_formation_id = (select id from public.formations where number = 4) where number = 3;
  update public.formations set next_formation_id = (select id from public.formations where number = 5) where number = 4;
  update public.formations set next_formation_id = (select id from public.formations where number = 6) where number = 5;
  update public.formations set next_formation_id = (select id from public.formations where number = 7) where number = 6;
  update public.formations set next_formation_id = (select id from public.formations where number = 8) where number = 7;
  update public.formations set next_formation_id = (select id from public.formations where number = 9) where number = 8;
  update public.formations set next_formation_id = (select id from public.formations where number = 10) where number = 9;
  update public.formations set next_formation_id = (select id from public.formations where number = 11) where number = 10;
  update public.formations set next_formation_id = null where number = 11;
  update public.formations set next_formation_id = (select id from public.formations where number = 13) where number = 12;
  update public.formations set next_formation_id = (select id from public.formations where number = 14) where number = 13;
  update public.formations set next_formation_id = (select id from public.formations where number = 15) where number = 14;
  update public.formations set next_formation_id = (select id from public.formations where number = 16) where number = 15;
  update public.formations set next_formation_id = null where number = 16;
end
$do$;
