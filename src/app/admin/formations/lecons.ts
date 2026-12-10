"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { requireAdmin } from "@/lib/auth";
import { blocksSchema } from "@/lib/blocks";
import { SLUG } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/* Éditeur de leçon du back-office. La RLS réserve déjà l'écriture des
   leçons, contenus et ressources aux admins ; on vérifie quand même ici
   que la leçon appartient bien à la formation de l'URL. */

const fail = (message: string): ActionState => ({ status: "error", message });
const ok = (message: string): ActionState => ({ status: "success", message, nonce: Date.now() });

async function lessonOf(slug: string, lessonId: string) {
  if (!SLUG.test(slug) || !z.uuid().safeParse(lessonId).success) return null;
  const supabase = await createClient();
  const [{ data: f }, { data: l }] = await Promise.all([
    supabase.from("formations").select("id").eq("slug", slug).maybeSingle(),
    supabase.from("lessons").select("module_id").eq("id", lessonId).maybeSingle(),
  ]);
  if (!f || !l) return null;
  const { data: mod } = await supabase
    .from("modules")
    .select("id")
    .eq("id", l.module_id)
    .eq("formation_id", f.id)
    .maybeSingle();
  return mod ? { supabase, formationId: f.id as string } : null;
}

const refresh = (slug: string, lessonId: string) => {
  revalidatePath(`/admin/formations/${slug}`);
  revalidatePath(`/admin/formations/${slug}/lecons/${lessonId}`);
  revalidatePath("/classe", "layout");
};

const VIDEO = z
  .string()
  .trim()
  .max(500, "Lien vidéo trop long.")
  .refine(
    (v) => v === "" || /^https:\/\/\S+$/.test(v) || /^[\w-]+(\/[\w.-]+)+$/.test(v),
    "Vidéo : collez un lien https (YouTube, Vimeo, fichier) ou un chemin du stockage privé.",
  );

const lessonInput = z.object({
  title: z.string().trim().min(1, "Le titre est obligatoire.").max(160, "Titre trop long (160 caractères)."),
  minutes: z.number().int().min(0).max(600).nullable(),
  video: VIDEO,
  essentials: z.array(z.string().trim().max(160, "Un point essentiel fait 160 caractères au plus.")).max(3),
  blocks: blocksSchema,
  isPreview: z.boolean(),
  status: z.enum(["brouillon", "publiee"]),
});
export type LessonInput = z.input<typeof lessonInput>;

export async function saveLesson(slug: string, lessonId: string, input: LessonInput): Promise<ActionState> {
  await requireAdmin();
  const found = await lessonOf(slug, lessonId);
  if (!found) return fail("Leçon introuvable.");
  const p = lessonInput.safeParse(input);
  if (!p.success) {
    const issue = p.error.issues[0];
    const where = issue?.path[0] === "blocks" && typeof issue.path[1] === "number" ? `Bloc ${issue.path[1] + 1} : ` : "";
    return fail(`${where}${issue?.message ?? "Valeurs invalides."}`);
  }
  const d = p.data;
  const quizKo = d.blocks.findIndex((b) => b.type === "quiz" && b.questions.some((q) => q.answer >= q.choices.length));
  if (quizKo >= 0) return fail(`Bloc ${quizKo + 1} : choisissez la bonne réponse de chaque question.`);

  const { supabase } = found;
  const { error } = await supabase
    .from("lessons")
    .update({
      title: d.title,
      duration_minutes: d.minutes,
      is_preview: d.isPreview,
      status: d.status,
      has_video: d.video !== "",
    })
    .eq("id", lessonId);
  if (error) return fail("Enregistrement impossible. Réessayez.");

  const { error: e2 } = await supabase.from("lesson_contents").upsert(
    {
      lesson_id: lessonId,
      video_path: d.video || null,
      essentials: d.essentials.filter(Boolean),
      blocks: d.blocks,
    },
    { onConflict: "lesson_id" },
  );
  if (e2) return fail("Le contenu n’a pas pu être enregistré.");
  refresh(slug, lessonId);
  return ok(d.status === "publiee" ? "Leçon enregistrée et publiée." : "Brouillon enregistré.");
}

const resourceInput = z.union([
  z.object({
    title: z.string().trim().min(1).max(160),
    path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[\w.-]{1,120}$/),
    size: z.number().int().min(0).max(200 * 1024 * 1024),
    kind: z.string().trim().max(40),
  }),
  z.object({
    title: z.string().trim().min(1, "Donnez un nom au lien.").max(160),
    url: z.string().trim().regex(/^https:\/\/\S+$/, "Le lien doit commencer par https://").max(500),
    kind: z.literal("lien"),
  }),
]);

export async function addResource(slug: string, lessonId: string, input: z.input<typeof resourceInput>): Promise<ActionState> {
  await requireAdmin();
  const found = await lessonOf(slug, lessonId);
  if (!found) return fail("Leçon introuvable.");
  const p = resourceInput.safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Ressource invalide.");
  const d = p.data;
  if ("path" in d && !d.path.startsWith(`${found.formationId}/${lessonId}/`)) return fail("Chemin de fichier invalide.");

  const { supabase } = found;
  const { count } = await supabase
    .from("lesson_resources")
    .select("id", { count: "exact", head: true })
    .eq("lesson_id", lessonId);
  const { error } = await supabase.from("lesson_resources").insert({
    lesson_id: lessonId,
    title: d.title,
    kind: d.kind || "fichier",
    position: count ?? 0,
    ...("path" in d ? { file_path: d.path, size_bytes: d.size } : { url: d.url }),
  });
  if (error) return fail("La ressource n’a pas pu être ajoutée.");
  refresh(slug, lessonId);
  return ok("Ressource ajoutée.");
}

export async function deleteResource(slug: string, lessonId: string, resourceId: string): Promise<ActionState> {
  await requireAdmin();
  const found = await lessonOf(slug, lessonId);
  if (!found || !z.uuid().safeParse(resourceId).success) return fail("Ressource introuvable.");
  const { supabase } = found;
  const { data } = await supabase
    .from("lesson_resources")
    .delete()
    .eq("id", resourceId)
    .eq("lesson_id", lessonId)
    .select("file_path")
    .maybeSingle();
  if (data?.file_path) await supabase.storage.from("formations").remove([data.file_path]);
  refresh(slug, lessonId);
  return ok("Ressource retirée.");
}
