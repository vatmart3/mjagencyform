/**
 * Crée le(s) compte(s) admin de test et charge le contenu de départ.
 *
 *   npm run seed
 *
 * Identifiants : supabase/seed.local.json (ignoré par git — le dépôt est
 * public). S'il n'existe pas, il est créé avec un mot de passe aléatoire
 * qui s'affiche une seule fois ici.
 *
 * Contenu (formations, atelier pilote) : supabase/seed.sql, à exécuter
 * dans le SQL Editor de Supabase — ou automatiquement si DATABASE_URL est
 * défini et que psql est installé.
 */
import { createClient } from "@supabase/supabase-js";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

type Admin = { email: string; password: string; first_name: string; last_name: string };

const root = resolve(__dirname, "..");
const localFile = resolve(root, "supabase/seed.local.json");

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const file = resolve(root, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

function loadAdmins(): Admin[] {
  if (!existsSync(localFile)) {
    const password = randomBytes(12).toString("base64url");
    const admins: Admin[] = [
      { email: "admin-test@mjform.local", password, first_name: "Admin", last_name: "Test" },
    ];
    writeFileSync(localFile, JSON.stringify({ admins }, null, 2) + "\n", { mode: 0o600 });
    console.log(`→ ${localFile} créé (ignoré par git).`);
  }
  const parsed = JSON.parse(readFileSync(localFile, "utf8")) as { admins: Admin[] };
  return parsed.admins;
}

async function main() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY sont nécessaires (voir .env.example).");
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  for (const admin of loadAdmins()) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: admin.email,
      password: admin.password,
      email_confirm: true,
      user_metadata: { first_name: admin.first_name, last_name: admin.last_name },
    });

    let userId = data.user?.id;
    if (error) {
      if (!/already|exists|registered/i.test(error.message)) throw error;
      // Déjà créé lors d'un précédent seed : on le retrouve.
      const { data: list } = await supabase.auth.admin.listUsers({ perPage: 1000 });
      userId = list.users.find((u) => u.email?.toLowerCase() === admin.email.toLowerCase())?.id;
      console.log(`• ${admin.email} existe déjà.`);
    } else {
      console.log(`✓ Compte créé : ${admin.email}`);
    }
    if (!userId) throw new Error(`Utilisateur introuvable : ${admin.email}`);

    const { error: roleError } = await supabase.from("profiles").update({ role: "admin" }).eq("id", userId);
    if (roleError) throw roleError;
    console.log(`  rôle admin attribué.`);
    console.log(`  identifiants : voir supabase/seed.local.json`);
  }

  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl) {
    execFileSync("psql", [dbUrl, "-v", "ON_ERROR_STOP=1", "-q", "-f", resolve(root, "supabase/seed.sql")], {
      stdio: "inherit",
    });
    console.log("✓ Contenu de départ chargé (supabase/seed.sql).");
  } else {
    console.log("\nContenu de départ : exécutez supabase/seed.sql dans Supabase → SQL Editor.");
    console.log("(Ou définissez DATABASE_URL pour que ce script le fasse.)");
  }
}

main().catch((e) => {
  console.error("✗", e instanceof Error ? e.message : e);
  process.exit(1);
});
