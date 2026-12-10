#!/usr/bin/env node
/* Transforme supabase/contenu/catalogue.json en migration SQL : les 16
   formations, leurs parcours et leurs leçons.

   Usage : node scripts/catalogue-vers-sql.mjs > supabase/migrations/<date>_catalogue_16_formations.sql

   - Les formations qui existent déjà (par le slug) sont MISES À JOUR, sans
     changer d'identifiant : achats, accès et progression des élèves sont
     conservés. Leurs leçons sont renommées sur place (même identifiant),
     dans l'ordre du programme.
   - « keepLessons » : la formation garde ses modules et ses leçons
     (formation 9, écrite depuis son propre fichier de contenu).
   - Les autres leçons sont créées EN BROUILLON : les élèves voient leur
     titre, avec « Bientôt disponible », jusqu'à ce que l'équipe les publie.
   - La leçon 1 (« Bienvenue ») de chaque formation est la leçon d'essai,
     ouverte à tout membre connecté.
   - La durée totale est répartie à parts égales entre les leçons
     (durées provisoires, modifiables dans le back-office).
   Rejouable : ne fait rien si le catalogue est déjà en place. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const { formations } = JSON.parse(readFileSync(resolve(root, "supabase/contenu/catalogue.json"), "utf8"));

const TAG = "$mj$";
const q = (s) => {
  if (s == null) return "null";
  if (String(s).includes(TAG)) throw new Error(`Étiquette ${TAG} dans : ${s}`);
  return `${TAG}${s}${TAG}`;
};
const arr = (xs, type = "text") => `array[${xs.map(q).join(", ")}]::${type}[]`;
const split = (total, n) => {
  const base = Math.floor(total / n);
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
};

const total = formations.reduce((s, f) => s + (f.lessons?.length ?? 0), 0);
const out = [];
out.push(`-- Généré par scripts/catalogue-vers-sql.mjs depuis supabase/contenu/catalogue.json. Ne pas modifier à la main.
-- ${formations.length} formations ; ${total} leçons décrites ici, plus celles de la formation 9.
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
  if exists (select 1 from public.formations where number = ${Math.max(...formations.map((f) => f.number))}) then
    return;
  end if;

  -- L'ancienne version de « Créer vos propres agents IA » (5 leçons de
  -- programme, sans contenu) laisse la place à la formation 9 : elle
  -- repasse en brouillon, sans rien supprimer.
  update public.formations set status = 'brouillon', number = null, track = null, position = 99
  where slug = 'creer-agents-ia';
`);

for (const f of formations) {
  out.push(`
  -- ${f.number}. ${f.title}
  f := (select id from public.formations where slug = ${q(f.slug)});
  if f is null then
    insert into public.formations (slug, title, status, position)
    values (${q(f.slug)}, ${q(f.title)}, 'publiee', ${f.number})
    returning id into f;
  end if;
  update public.formations set
    title = ${q(f.title)},
    subtitle = ${q(f.subtitle)},
    track = ${q(f.track)},
    number = ${f.number},
    level = ${q(f.level)},
    reflexes = ${arr(f.reflexes)},
    duration_minutes = ${f.minutes},
    position = ${f.number},
    status = 'publiee'${f.keepLessons ? "" : `,
    description = null`}
  where id = f;`);

  if (f.keepLessons) {
    // Leçons conservées : durées provisoires, leçon d'essai, publiées.
    out.push(`
  select array_agg(x.id order by mo.position, x.position) into ids
  from public.lessons x join public.modules mo on mo.id = x.module_id where mo.formation_id = f;
  n := coalesce(cardinality(ids), 0);
  for i in 1 .. n loop
    update public.lessons set
      duration_minutes = coalesce(duration_minutes, ${f.minutes} / n + case when i <= ${f.minutes} % n then 1 else 0 end),
      is_preview = (i = 1),
      status = 'publiee'
    where id = ids[i];
  end loop;`);
    continue;
  }

  const mins = split(f.minutes, f.lessons.length);
  out.push(`
  titles := ${arr(f.lessons)};
  mins := array[${mins.join(", ")}];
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
  end if;`);
}

out.push(`

  -- Formation conseillée ensuite (écran « Formation terminée »).`);
for (const f of formations) {
  out.push(`
  update public.formations set next_formation_id = ${
    f.next ? `(select id from public.formations where number = ${f.next})` : "null"
  } where number = ${f.number};`);
}
out.push(`
end
$do$;
`);

process.stdout.write(out.join(""));
