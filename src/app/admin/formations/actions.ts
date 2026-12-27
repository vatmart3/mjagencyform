"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth";
import { SLUG } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/* Back-office des formations. Écrit au nom de l'admin : la RLS réserve
   déjà ces tables (formations, modules, vidéos, inscriptions) à l'équipe. */

const fail = (message: string): ActionState => ({ status: "error", message });
const ok = (message: string): ActionState => ({ status: "success", message, nonce: Date.now() });
const refresh = (slug: string) => {
  revalidatePath(`/admin/formations/${slug}`);
  revalidatePath("/classe", "layout");
};

async function formationId(slug: string) {
  if (!SLUG.test(slug)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("formations").select("id").eq("slug", slug).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

const settings = z.object({
  status: z.enum(["brouillon", "publiee"]),
  price: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s|€/g, "").replace(",", "."))
    .refine((v) => v === "" || /^\d{1,5}(\.\d{1,2})?$/.test(v), "Prix invalide : par exemple 149 ou 149,90."),
  survey: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Le lien doit commencer par https://")
    .refine((v) => v.length <= 500, "Lien trop long."),
});

export async function updateFormation(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = await formationId(slug);
  if (!id) return fail("Formation introuvable.");
  const p = settings.safeParse({ status: fd.get("status"), price: fd.get("price") ?? "", survey: fd.get("survey") ?? "" });
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Valeurs invalides.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("formations")
    .update({
      status: p.data.status,
      price_online_cents: p.data.price === "" ? null : Math.round(Number(p.data.price) * 100),
      survey_url: p.data.survey || null,
    })
    .eq("id", id);
  if (error) return fail("Enregistrement impossible. Réessayez.");
  refresh(slug);
  return ok("Réglages enregistrés.");
}

const presentation = z.object({
  accroche: z.string().trim().max(160, "Accroche trop longue (160 caractères)."),
  resultats: z
    .array(z.string().trim().min(1).max(80, "Un résultat fait 80 caractères au plus."))
    .max(6, "6 résultats au plus."),
});

/** Mise en avant, accroche et résultats : ce que voit un visiteur dans le catalogue. */
export async function updatePresentation(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = await formationId(slug);
  if (!id) return fail("Formation introuvable.");
  const p = presentation.safeParse({
    accroche: fd.get("accroche") ?? "",
    resultats: String(fd.get("resultats") ?? "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean),
  });
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Valeurs invalides.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("formations")
    .update({ en_avant: fd.get("en_avant") === "oui", accroche: p.data.accroche || null, resultats: p.data.resultats })
    .eq("id", id);
  if (error) return fail("Enregistrement impossible. Réessayez.");
  refresh(slug);
  return ok("Présentation enregistrée.");
}

const video = z.object({
  title: z.string().trim().max(160, "Titre trop long."),
  minutes: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d{1,3}$/.test(v) && Number(v) >= 1), "Durée en minutes : un nombre entre 1 et 600."),
  source: z
    .string()
    .trim()
    .max(500, "Lien trop long.")
    .refine(
      (v) => v === "" || /^https:\/\/\S+$/.test(v) || /^[\w-]+(\/[\w.-]+)+$/.test(v),
      "Collez un lien https (YouTube, Vimeo, fichier vidéo) ou un chemin du stockage privé.",
    ),
});

export async function saveModuleVideo(slug: string, moduleId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = await formationId(slug);
  if (!id || !z.uuid().safeParse(moduleId).success) return fail("Module introuvable.");
  const p = video.safeParse({ title: fd.get("title") ?? "", minutes: fd.get("minutes") ?? "", source: fd.get("source") ?? "" });
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Valeurs invalides.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("modules")
    .update({ video_title: p.data.title || null, video_minutes: p.data.minutes ? Number(p.data.minutes) : null })
    .eq("id", moduleId)
    .eq("formation_id", id);
  if (error) return fail("Enregistrement impossible. Réessayez.");

  const { error: e2 } = p.data.source
    ? await supabase.from("module_videos").upsert({ module_id: moduleId, source: p.data.source }, { onConflict: "module_id" })
    : await supabase.from("module_videos").delete().eq("module_id", moduleId);
  if (e2) return fail("La vidéo n’a pas pu être enregistrée.");
  refresh(slug);
  return ok(p.data.source ? "Vidéo enregistrée." : "Vidéo retirée : les élèves voient « bientôt disponible ».");
}

/** Après le dépôt du PDF dans le stockage (fait par le navigateur de l'admin). */
export async function setWorkbook(slug: string, uploaded: boolean): Promise<ActionState> {
  await requireAdmin();
  const id = await formationId(slug);
  if (!id) return fail("Formation introuvable.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("formations")
    .update({ workbook_path: uploaded ? `${id}/cahier.pdf` : null })
    .eq("id", id);
  if (error) return fail("Enregistrement impossible.");
  if (!uploaded) await supabase.storage.from("formations").remove([`${id}/cahier.pdf`]);
  refresh(slug);
  return ok(uploaded ? "Cahier en ligne." : "Cahier retiré.");
}

export async function grantAccess(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = await formationId(slug);
  if (!id) return fail("Formation introuvable.");
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const note = String(fd.get("note") ?? "").trim().slice(0, 200);
  if (!z.email().safeParse(email).success) return fail("Adresse email invalide.");

  const supabase = await createClient();
  const { data: who } = await supabase.from("profiles").select("id, first_name").ilike("email", email).maybeSingle();
  if (!who) return fail("Aucun compte avec cet email. La personne doit d’abord créer son compte.");
  const { error } = await supabase
    .from("enrollments")
    .upsert(
      { user_id: who.id, formation_id: id, source: "manuel", granted_by: admin.id, note: note || "Accès ouvert par l’équipe" },
      { onConflict: "user_id,formation_id", ignoreDuplicates: true },
    );
  if (error) return fail("L’accès n’a pas pu être ouvert.");
  refresh(slug);
  return ok(`Accès ouvert${who.first_name ? ` pour ${who.first_name}` : ""}.`);
}

export async function revokeAccess(slug: string, userId: string) {
  await requireAdmin();
  const id = await formationId(slug);
  if (!id || !z.uuid().safeParse(userId).success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("enrollments").delete().eq("user_id", userId).eq("formation_id", id);
  if (error) console.error("retrait accès", error.message);
  refresh(slug);
}
