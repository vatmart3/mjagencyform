"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireProfile } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { SLUG } from "@/lib/format";
import { isOnSale } from "@/lib/sale";
import { createCheckoutSession, stripeReady } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/* Écritures de la salle de classe, toujours au nom du membre : la RLS
   vérifie l'accès à la leçon (progression, notes, questions) et réserve
   les réponses à l'équipe. */

const ids = z.object({ slug: z.string().regex(SLUG), lessonId: z.uuid() });
const path = (slug: string, lessonId: string) => `/classe/${slug}/${lessonId}`;
const fail = (message: string): ActionState => ({ status: "error", message });
const ok = (message?: string): ActionState => ({ status: "success", message, nonce: Date.now() });

/** Coche (ou décoche) une leçon ; « J'ai terminé » enchaîne sur la suivante,
    ou sur la page de fin (« bilan ») après la dernière leçon. */
export async function setLessonDone(slug: string, lessonId: string, done: boolean, nextId: string | null) {
  const profile = await requireProfile();
  const p = ids.safeParse({ slug, lessonId });
  if (!p.success) return;
  const next = nextId === "bilan" || (nextId && z.uuid().safeParse(nextId).success) ? nextId : null;

  const supabase = await createClient();
  const { error } = await supabase
    .from("lesson_progress")
    .upsert(
      {
        user_id: profile.id,
        lesson_id: lessonId,
        completed_at: done ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,lesson_id" },
    );
  if (error) console.error("progression", error.message);

  revalidatePath("/classe", "layout");
  if (!error && done && next) redirect(path(slug, next));
}

/** Bouton rond « Terminé » de la page leçon : coche ou décoche, sans quitter la page. */
export async function markLessonDone(slug: string, lessonId: string, done: boolean): Promise<{ ok: boolean }> {
  const profile = await requireProfile();
  if (!ids.safeParse({ slug, lessonId }).success) return { ok: false };
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("lesson_progress")
    .upsert(
      { user_id: profile.id, lesson_id: lessonId, completed_at: done ? now : null, updated_at: now },
      { onConflict: "user_id,lesson_id" },
    );
  if (error) console.error("progression", error.message);
  revalidatePath("/classe", "layout");
  return { ok: !error };
}

/** Position de lecture de la vidéo, pour reprendre où l'élève s'était arrêté. */
export async function saveVideoPosition(lessonId: string, seconds: number): Promise<void> {
  const profile = await requireProfile();
  if (!z.uuid().safeParse(lessonId).success || !Number.isFinite(seconds)) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("lesson_progress")
    .upsert(
      { user_id: profile.id, lesson_id: lessonId, video_position_seconds: Math.max(0, Math.min(86400, Math.floor(seconds))) },
      { onConflict: "user_id,lesson_id" },
    );
  if (error) console.error("position vidéo", error.message);
}

/** « Mes notes » : enregistrement automatique pendant la frappe. */
export async function saveNoteText(lessonId: string, content: string): Promise<{ ok: boolean }> {
  const profile = await requireProfile();
  if (!z.uuid().safeParse(lessonId).success || typeof content !== "string" || content.length > 20000) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from("lesson_notes")
    .upsert({ user_id: profile.id, lesson_id: lessonId, content }, { onConflict: "user_id,lesson_id" });
  if (error) console.error("notes", error.message);
  return { ok: !error };
}

export async function saveNote(slug: string, lessonId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  if (!ids.safeParse({ slug, lessonId }).success) return fail("Leçon introuvable.");
  const content = String(fd.get("content") ?? "");
  if (content.length > 20000) return fail("Vos notes dépassent 20 000 caractères.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("lesson_notes")
    .upsert({ user_id: profile.id, lesson_id: lessonId, content }, { onConflict: "user_id,lesson_id" });
  if (error) return fail("Vos notes n’ont pas pu être enregistrées. Réessayez.");
  return ok("Notes enregistrées.");
}

const body = (max: number) =>
  z.string().trim().min(1, "Écrivez votre message.").max(max, `${max} caractères maximum.`);

export async function askQuestion(slug: string, lessonId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  if (!ids.safeParse({ slug, lessonId }).success) return fail("Leçon introuvable.");
  const parsed = body(4000).safeParse(fd.get("body") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await createClient();
  const { error } = await supabase
    .from("lesson_questions")
    .insert({ lesson_id: lessonId, author_id: profile.id, body: parsed.data });
  if (error) return fail("Votre question n’a pas pu être envoyée. Réessayez.");
  revalidatePath(path(slug, lessonId));
  return ok();
}

export async function answerQuestion(
  slug: string,
  lessonId: string,
  questionId: string,
  _: ActionState,
  fd: FormData,
): Promise<ActionState> {
  const profile = await requireProfile();
  if (profile.role !== "admin") return fail("Les réponses sont réservées à l’équipe MJ FORM.");
  if (!ids.safeParse({ slug, lessonId }).success || !z.uuid().safeParse(questionId).success) {
    return fail("Question introuvable.");
  }
  const parsed = body(8000).safeParse(fd.get("body") ?? "");
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await createClient();
  const { error } = await supabase
    .from("lesson_answers")
    .insert({ question_id: questionId, author_id: profile.id, body: parsed.data });
  if (error) return fail("La réponse n’a pas pu être envoyée. Réessayez.");
  await supabase.from("lesson_questions").update({ is_resolved: true }).eq("id", questionId);
  revalidatePath(path(slug, lessonId));
  return ok();
}

export async function setResolved(slug: string, lessonId: string, questionId: string, resolved: boolean) {
  await requireProfile();
  if (!ids.safeParse({ slug, lessonId }).success || !z.uuid().safeParse(questionId).success) return;
  const supabase = await createClient();
  await supabase.from("lesson_questions").update({ is_resolved: resolved }).eq("id", questionId);
  revalidatePath(path(slug, lessonId));
}

export async function deleteQuestion(slug: string, lessonId: string, questionId: string) {
  await requireProfile();
  if (!ids.safeParse({ slug, lessonId }).success || !z.uuid().safeParse(questionId).success) return;
  const supabase = await createClient();
  await supabase.from("lesson_questions").delete().eq("id", questionId);
  revalidatePath(path(slug, lessonId));
}

export async function deleteAnswer(slug: string, lessonId: string, answerId: string) {
  const profile = await requireProfile();
  if (profile.role !== "admin") return;
  if (!ids.safeParse({ slug, lessonId }).success || !z.uuid().safeParse(answerId).success) return;
  const supabase = await createClient();
  await supabase.from("lesson_answers").delete().eq("id", answerId);
  revalidatePath(path(slug, lessonId));
}

/** Achat en ligne : crée l'achat « en attente » puis envoie vers Stripe Checkout.
    L'accès n'est ouvert QUE par le webhook, une fois le paiement confirmé. */
export async function startCheckout(slug: string, fd?: FormData) {
  const profile = await requireProfile();
  if (!SLUG.test(slug) || !stripeReady()) redirect(`/classe/${slug}`);
  // Case obligatoire : CGV acceptées et accès immédiat demandé, ce qui
  // vaut renonciation au droit de rétractation (art. L221-28, 13°).
  if (fd?.get("accord") !== "oui") redirect(`/classe/${slug}?achat=accord`);
  const consentAt = new Date().toISOString();

  const supabase = await createClient();
  const { data: f } = await supabase
    .from("formations")
    .select("id, title, price_online_cents, status, is_free")
    .eq("slug", slug)
    .maybeSingle();
  if (!f || f.status !== "publiee" || f.is_free || f.price_online_cents == null || f.price_online_cents <= 0) {
    redirect(`/classe/${slug}`);
  }
  // Pas de vente tant que les leçons et les vidéos annoncées ne sont pas prêtes.
  if (!(await isOnSale(f.id))) redirect(`/classe/${slug}`);
  const { data: access } = await supabase.rpc("has_formation_access", { p_formation_id: f.id });
  if (access === true) redirect(`/classe/${slug}`);

  const admin = createAdminClient()!;
  const { data: purchase, error } = await admin
    .from("purchases")
    .insert({ user_id: profile.id, kind: "formation", formation_id: f.id, amount_cents: f.price_online_cents })
    .select("id")
    .single();
  if (error || !purchase) {
    console.error("achat", error?.message);
    redirect(`/classe/${slug}?achat=erreur`);
  }

  const base = siteUrl();
  const session = await createCheckoutSession({
    purchaseId: purchase.id,
    userId: profile.id,
    formationId: f.id,
    slug,
    title: f.title,
    amountCents: f.price_online_cents,
    email: profile.email,
    successUrl: `${base}/classe/${slug}?achat=merci`,
    cancelUrl: `${base}/classe/${slug}`,
    consentAt,
  });
  if (!session) redirect(`/classe/${slug}?achat=erreur`);
  await admin.from("purchases").update({ stripe_checkout_session_id: session.id }).eq("id", purchase.id);
  redirect(session.url);
}

const reviewSchema = z.object({
  prenom: z.string().trim().min(1, "Indiquez votre prénom.").max(80),
  metier: z.string().trim().max(80),
  ville: z.string().trim().max(80),
  texte: z.string().trim().min(10, "Écrivez au moins une phrase (10 caractères).").max(1200, "1 200 caractères maximum."),
});

/** Avis laissé à la fin d'une formation. Jamais publié tout seul : l'équipe le valide. */
export async function submitReview(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  if (!SLUG.test(slug)) return fail("Formation inconnue.");
  const p = reviewSchema.safeParse({
    prenom: fd.get("prenom") ?? "",
    metier: fd.get("metier") ?? "",
    ville: fd.get("ville") ?? "",
    texte: fd.get("texte") ?? "",
  });
  if (!p.success) return fail(p.error.issues[0].message);
  const supabase = await createClient();
  const { data: f } = await supabase.from("formations").select("id").eq("slug", slug).maybeSingle();
  if (!f) return fail("Formation inconnue.");
  const { error } = await supabase.from("avis").insert({
    user_id: profile.id,
    formation_id: f.id,
    prenom: p.data.prenom,
    metier: p.data.metier || null,
    ville: p.data.ville || null,
    texte: p.data.texte,
    accord_publication: fd.get("accord") === "oui",
  });
  if (error) {
    if (error.code === "23505") return fail("Vous avez déjà laissé un avis sur cette formation. Merci !");
    console.error("avis", error.message);
    return fail("Votre avis n’a pas pu être enregistré. Réessayez.");
  }
  revalidatePath(`/classe/${slug}/bilan`);
  return ok("Merci ! L’équipe lit chaque avis avant de le publier.");
}
