"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/* Le membre écrit lui-même sa présentation publique. La RLS ne laisse
   modifier que son propre profil, et un déclencheur protège les colonnes
   sensibles (rôle, email, code de parrainage…). */

const schema = z.object({
  headline: z.string().trim().max(80, "Votre métier : 80 caractères maximum."),
  bio: z.string().trim().max(280, "Votre présentation : 280 caractères maximum."),
});

export async function updateIntro(_: ActionState, fd: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const parsed = schema.safeParse({ headline: fd.get("headline") ?? "", bio: fd.get("bio") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ headline: parsed.data.headline || null, bio: parsed.data.bio || null })
    .eq("id", profile.id);
  if (error) return { status: "error", message: "Votre présentation n’a pas pu être enregistrée. Réessayez." };

  revalidatePath("/", "layout");
  return { status: "success", message: "Présentation enregistrée.", nonce: Date.now() };
}
