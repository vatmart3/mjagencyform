"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { euro } from "@/lib/format";
import { referralTerms } from "@/lib/parrainage";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/* Profil du membre, toujours à son nom : la RLS ne laisse modifier que
   son propre profil, et un déclencheur protège rôle, email et code de
   parrainage. Les photos vont dans avatars/<son id>/… (règle du stockage). */

const identity = z.object({
  first_name: z.string().trim().min(1, "Indiquez votre prénom.").max(80, "Prénom : 80 caractères maximum."),
  // Facultatif : l'inscription ne demande que le prénom.
  last_name: z.string().trim().max(80, "Nom : 80 caractères maximum."),
  company: z.string().trim().max(160, "Entreprise : 160 caractères maximum."),
});

export async function updateIdentity(_: ActionState, fd: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const parsed = identity.safeParse({
    first_name: fd.get("first_name") ?? "",
    last_name: fd.get("last_name") ?? "",
    company: fd.get("company") ?? "",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ ...parsed.data, company: parsed.data.company || null })
    .eq("id", profile.id);
  if (error) return { status: "error", message: "Vos informations n’ont pas pu être enregistrées. Réessayez." };

  revalidatePath("/", "layout");
  return { status: "success", message: "Informations enregistrées.", nonce: Date.now() };
}

/** Enregistre la photo déjà déposée par le navigateur (ou la retire avec null),
    puis supprime l'ancienne pour ne pas laisser de fichiers orphelins. */
export async function setAvatar(path: string | null): Promise<{ ok: boolean; message?: string }> {
  const profile = await requireProfile();
  const ownFile = new RegExp(`^${profile.id}/[A-Za-z0-9._-]{1,80}$`);
  if (path !== null && !ownFile.test(path)) return { ok: false, message: "Photo invalide." };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", profile.id);
  if (error) return { ok: false, message: "La photo n’a pas pu être enregistrée. Réessayez." };

  const old = profile.avatar_path;
  if (old && old !== path && old.startsWith(`${profile.id}/`)) {
    await supabase.storage.from("avatars").remove([old]);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Code de parrainage saisi après l'inscription (une fois, dans les 30 jours). */
export async function saveReferrer(_: ActionState, fd: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) return { status: "error", message: "Ce code ne ressemble pas à un code de parrainage." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_my_referrer", { p_code: code });
  if (error) return { status: "error", message: "Le code n’a pas pu être enregistré. Réessayez." };
  const welcome = data === "ok" ? ((await referralTerms(profile.id))?.welcome_cents ?? 0) : 0;
  const messages: Record<string, ActionState> = {
    ok: {
      status: "success",
      message: welcome > 0 ? `C’est noté : votre premier achat coûtera ${euro(welcome)} de moins.` : "Merci ! Votre parrain est enregistré.",
      nonce: Date.now(),
    },
    deja: { status: "error", message: "Votre parrain est déjà enregistré." },
    inconnu: { status: "error", message: "Code inconnu. Vérifiez-le auprès de la personne qui vous a invité." },
    "soi-meme": { status: "error", message: "C’est votre propre code : il sert à inviter les autres." },
    "trop-tard": { status: "error", message: "Le code se saisit dans les 30 jours qui suivent l’inscription." },
  };
  revalidatePath("/profil");
  return messages[String(data)] ?? { status: "error", message: "Le code n’a pas pu être enregistré." };
}

/** Le membre choisit d'annoncer son arrivée dans la communauté. */
export async function announceArrival(): Promise<{ ok: boolean }> {
  await requireProfile();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("announce_arrival");
  if (error) console.error("arrivée", error.message);
  revalidatePath("/", "layout");
  return { ok: data === true };
}
