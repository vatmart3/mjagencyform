"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/* Ateliers à Sète : l'équipe crée une date, voit les inscrits, annule.
   Écrit au nom de l'admin (la RLS réserve l'écriture à l'équipe). */

const schema = z.object({
  formation: z.string().uuid("Choisissez la formation."),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide."),
  heure: z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide."),
  duree: z.coerce.number().int().min(15, "Durée trop courte.").max(600, "Durée trop longue."),
  places: z.coerce.number().int().min(1, "Au moins une place.").max(60, "60 places au plus."),
  prix: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s|€/g, "").replace(",", "."))
    .refine((v) => /^\d{1,5}(\.\d{1,2})?$/.test(v), "Prix invalide : par exemple 99."),
  lieu: z.string().trim().min(1, "Indiquez le lieu.").max(120),
  adresse: z.string().trim().max(200),
});

/** Heure de Paris → instant UTC (gère l'heure d'été). */
function parisToIso(date: string, time: string) {
  const guess = new Date(`${date}T${time}:00Z`);
  const paris = new Date(guess.toLocaleString("en-US", { timeZone: "Europe/Paris" }));
  const utc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (paris.getTime() - utc.getTime())).toISOString();
}

export async function createWorkshop(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const p = schema.safeParse(Object.fromEntries(["formation", "date", "heure", "duree", "places", "prix", "lieu", "adresse"].map((k) => [k, fd.get(k) ?? ""])));
  if (!p.success) return { status: "error", message: p.error.issues[0]?.message ?? "Valeurs invalides." };
  const startsAt = parisToIso(p.data.date, p.data.heure);
  if (new Date(startsAt) <= new Date()) return { status: "error", message: "La date doit être dans le futur." };

  const supabase = await createClient();
  const { data: f } = await supabase.from("formations").select("id, slug, title").eq("id", p.data.formation).maybeSingle();
  if (!f) return { status: "error", message: "Formation introuvable." };
  const { error } = await supabase.from("workshops").insert({
    slug: `${f.slug}-${p.data.date}-${p.data.heure.replace(":", "h")}`.slice(0, 80),
    title: f.title,
    starts_at: startsAt,
    duration_minutes: p.data.duree,
    capacity: p.data.places,
    price_cents: Math.round(Number(p.data.prix) * 100),
    location_name: p.data.lieu,
    address: p.data.adresse || null,
    formation_id: f.id,
    status: fd.get("publier") === "oui" ? "publie" : "brouillon",
  });
  if (error) {
    if (error.code === "23505") return { status: "error", message: "Un atelier existe déjà pour cette formation à cette heure." };
    console.error("atelier", error.message);
    return { status: "error", message: "Enregistrement impossible. Réessayez." };
  }
  revalidatePath("/admin/ateliers");
  revalidatePath("/classe", "layout");
  revalidatePath("/calendrier");
  return { status: "success", message: "Date créée.", nonce: Date.now() };
}

export async function setWorkshopStatus(id: string, status: "publie" | "annule" | "brouillon") {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success || !["publie", "annule", "brouillon"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("workshops").update({ status }).eq("id", id);
  revalidatePath("/admin/ateliers");
  revalidatePath("/classe", "layout");
  revalidatePath("/calendrier");
}
