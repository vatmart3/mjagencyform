#!/usr/bin/env node
/* Transforme un fichier de contenu (supabase/contenu/*.md) en migration SQL
   qui crée la formation, ses modules, ses leçons et leur texte.

   Usage : node scripts/contenu-vers-sql.mjs supabase/contenu/creer-son-agent-ia.md > migration.sql

   La migration est idempotente : si une formation porte déjà ce slug,
   elle ne fait rien. La formation est créée EN BROUILLON (invisible des
   élèves) ; on la publie ensuite depuis le back-office. */

import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage : node scripts/contenu-vers-sql.mjs <fichier.md>");
  process.exit(1);
}

const source = readFileSync(file, "utf8").replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "");
const formation = {};
const modules = [];
let outro = null;
let current = null; // { kind: "module" | "lesson" | "outro", target, body: [] }

const flush = () => {
  if (current && current.kind !== "module") current.target.body = current.body.join("\n").trim();
};

for (const line of source.split("\n")) {
  let m;
  if ((m = /^@formation\s+(\w+)\s+(.+)$/.exec(line))) {
    formation[m[1]] = m[2].trim();
  } else if ((m = /^# MODULE (\d+) \| (.+)$/.exec(line))) {
    flush();
    const mod = { number: Number(m[1]), title: m[2].trim(), lessons: [] };
    modules.push(mod);
    current = { kind: "module", target: mod, body: [] };
  } else if ((m = /^## LEÇON \| (.+)$/.exec(line))) {
    flush();
    const lesson = { title: m[1].trim(), body: "" };
    modules.at(-1).lessons.push(lesson);
    current = { kind: "lesson", target: lesson, body: [] };
  } else if (/^# FIN\s*$/.test(line)) {
    flush();
    outro = { body: "" };
    current = { kind: "outro", target: outro, body: [] };
  } else if (current?.kind === "module" && (m = /^@(\w+)\s+(.+)$/.exec(line))) {
    current.target[m[1]] = m[2].trim();
  } else if (current && current.kind !== "module") {
    current.body.push(line);
  }
}
flush();

const required = ["slug", "title"];
for (const k of required) if (!formation[k]) throw new Error(`@formation ${k} manquant`);

// Texte SQL : guillemets dollar avec une étiquette absente du contenu.
const TAG = "$mj$";
if (source.includes(TAG)) throw new Error("Le contenu contient l'étiquette $mj$");
const q = (v) => (v == null || v === "" ? "null" : `${TAG}${v}${TAG}`);
const n = (v) => (v == null || v === "" ? "null" : String(Number(v)));

const out = [];
out.push(`-- Généré par scripts/contenu-vers-sql.mjs depuis ${file}. Ne pas modifier à la main.`);
out.push(`do $do$`);
out.push(`declare f uuid; m uuid; l uuid;`);
out.push(`begin`);
out.push(`  if exists (select 1 from public.formations where slug = ${q(formation.slug)}) then return; end if;`);
out.push(
  `  insert into public.formations (slug, title, subtitle, description, duration_minutes, first_module_number, status, position, outro)`,
);
out.push(
  `  values (${q(formation.slug)}, ${q(formation.title)}, ${q(formation.subtitle)}, ${q(formation.description)}, ${n(
    formation.duration_minutes,
  )}, ${n(formation.first_module_number ?? 1)}, 'brouillon', coalesce((select max(position) from public.formations), 0) + 1, ${q(
    outro?.body,
  )})`,
);
out.push(`  returning id into f;`);
if (formation.workbook_path) {
  out.push(`  update public.formations set workbook_path = f::text || '/' || ${q(formation.workbook_path)} where id = f;`);
}
modules.forEach((mod, mi) => {
  out.push(``);
  out.push(`  -- Module ${mod.number} · ${mod.title}`);
  out.push(`  insert into public.modules (formation_id, title, description, position, video_title, video_minutes)`);
  out.push(
    `  values (f, ${q(mod.title)}, ${q(mod.description)}, ${mi + 1}, ${q(mod.video_title)}, ${n(mod.video_minutes)}) returning id into m;`,
  );
  mod.lessons.forEach((lesson, li) => {
    out.push(`  insert into public.lessons (module_id, title, position) values (m, ${q(lesson.title)}, ${li + 1}) returning id into l;`);
    out.push(`  insert into public.lesson_contents (lesson_id, body) values (l, ${q(lesson.body)});`);
  });
});
out.push(`end`);
out.push(`$do$;`);
process.stdout.write(out.join("\n") + "\n");
