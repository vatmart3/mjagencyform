"use server";

import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { getCurrentProfile } from "@/lib/auth";
import { SLUG } from "@/lib/format";
import { publicDb } from "@/lib/public-read";

/* « Prévenez-moi » : ouvert aux visiteurs. L'écriture passe par le
   serveur (la base ne laisse rien écrire au navigateur), avec un
   consentement obligatoire. Une seule demande par email et par
   formation : redemander ne crée pas de doublon. */

const schema = z.object({
  kind: z.enum(["bientot", "ouverture"]),
  email: z.string().trim().toLowerCase().max(254).email("Cette adresse email ne semble pas valide."),
});

export async function requestAlert(slug: string, kind: string, _: ActionState, fd: FormData): Promise<ActionState> {
  // Champ piège invisible : rempli = robot. On répond « merci » sans rien enregistrer.
  if (String(fd.get("site") ?? "") !== "") return { status: "success", message: "C’est noté." };
  if (!SLUG.test(slug)) return { status: "error", message: "Formation inconnue." };
  const p = schema.safeParse({ kind, email: fd.get("email") ?? "" });
  if (!p.success) return { status: "error", message: p.error.issues[0].message };
  if (fd.get("accord") !== "oui") {
    return { status: "error", message: "Cochez la case pour accepter de recevoir cet email." };
  }

  const db = publicDb();
  if (!db) return { status: "error", message: "Service indisponible. Réessayez plus tard." };
  const { data: f } = await db.from("formations").select("id").eq("slug", slug).eq("status", "publiee").maybeSingle();
  if (!f) return { status: "error", message: "Formation inconnue." };

  const profile = await getCurrentProfile();
  const { error } = await db
    .from("alertes")
    .insert({ kind: p.data.kind, formation_id: f.id, email: p.data.email, user_id: profile?.id ?? null });
  if (error && error.code !== "23505") {
    console.error("alerte", error.message);
    return { status: "error", message: "La demande n’a pas pu être enregistrée. Réessayez." };
  }
  return {
    status: "success",
    message: kind === "ouverture" ? "C’est noté : un email à l’ouverture, et c’est tout." : "C’est noté : un email quand elle sera prête, et c’est tout.",
    nonce: Date.now(),
  };
}
