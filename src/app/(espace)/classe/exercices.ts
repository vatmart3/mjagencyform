"use server";

import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { EXERCISE_KEY } from "@/lib/exercises";
import { createClient } from "@/lib/supabase/server";

/* Enregistrement automatique des exercices (fiche de poste, grille du
   crash test, quiz, cases « Fini quand »…). Écrit AU NOM de l'élève :
   la RLS n'accepte que ses propres lignes, et seulement s'il a accès à
   la formation. */

const input = z.object({
  formationId: z.uuid(),
  key: z.string().regex(EXERCISE_KEY),
});

export async function saveExercise(formationId: string, key: string, data: unknown): Promise<{ ok: boolean }> {
  const profile = await requireProfile();
  if (!input.safeParse({ formationId, key }).success) return { ok: false };
  const json = JSON.stringify(data ?? null);
  if (json.length > 30000) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase
    .from("exercise_responses")
    .upsert(
      { user_id: profile.id, formation_id: formationId, key, data: JSON.parse(json) },
      { onConflict: "user_id,formation_id,key" },
    );
  if (error) console.error("exercice", key, error.message);
  return { ok: !error };
}
