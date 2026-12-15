"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { IMAGE_PATH, MAX_IMAGES } from "@/lib/community-shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/* Les écritures passent par le client « au nom du membre » : la RLS
   vérifie l'auteur, réserve les annonces et l'épinglage à l'équipe, et
   ne laisse supprimer que ses propres messages (ou tout, pour un admin). */

export type ActionState = { status: "idle" | "error" | "success"; message?: string; nonce?: number };

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} : à compléter.`)
    .max(max, `${label} : ${max} caractères maximum.`);

const postSchema = z.object({
  category: z.enum(["questions", "reussites", "annonces"], { error: "Choisissez une catégorie." }),
  title: text(1, 160, "Titre"),
  body: text(0, 8000, "Message"),
});

/** Images jointes : uniquement des fichiers déjà déposés dans le dossier du membre. */
function readImages(formData: FormData, userId: string): { images: string[] } | { error: string } {
  const paths = [...new Set(formData.getAll("images").map(String))];
  if (paths.length > MAX_IMAGES) return { error: `${MAX_IMAGES} images au maximum par message.` };
  if (!paths.every((p) => IMAGE_PATH.test(p) && p.startsWith(`${userId}/`))) {
    return { error: "Une image jointe n’est pas valide. Retirez-la et ajoutez-la de nouveau." };
  }
  return { images: paths };
}

/** Supprime les fichiers d'images, quel que soit leur auteur : appelé
    seulement après une suppression autorisée par la RLS. */
async function removeImages(paths: string[]) {
  if (!paths.length) return;
  const admin = createAdminClient();
  if (admin) await admin.storage.from("communaute").remove(paths);
  else await (await createClient()).storage.from("communaute").remove(paths);
}

export async function createPost(_: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const parsed = postSchema.safeParse({
    category: formData.get("category"),
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };
  if (parsed.data.category === "annonces" && profile.role !== "admin") {
    return { status: "error", message: "Les annonces sont réservées à l’équipe MJ FORM." };
  }
  const read = readImages(formData, profile.id);
  if ("error" in read) return { status: "error", message: read.error };
  const { images } = read;
  if (!parsed.data.body && !images.length) return { status: "error", message: "Message : à compléter, ou ajoutez une image." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .insert({ ...parsed.data, images, author_id: profile.id })
    .select("id")
    .single();
  if (error || !data) return { status: "error", message: "La publication n’a pas abouti. Réessayez dans un instant." };

  revalidatePath("/");
  redirect(`/communaute/${data.id}`);
}

const id = z.uuid();

export async function createReply(postId: string, _: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const parsed = text(0, 4000, "Commentaire").safeParse(formData.get("body") ?? "");
  if (!id.safeParse(postId).success) return { status: "error", message: "Message introuvable." };
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };
  const read = readImages(formData, profile.id);
  if ("error" in read) return { status: "error", message: read.error };
  const { images } = read;
  if (!parsed.data && !images.length) return { status: "error", message: "Écrivez un commentaire ou ajoutez une image." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("post_replies")
    .insert({ post_id: postId, author_id: profile.id, body: parsed.data, images });
  if (error) return { status: "error", message: "Le commentaire n’a pas été envoyé. Réessayez dans un instant." };

  revalidatePath(`/communaute/${postId}`);
  revalidatePath("/");
  return { status: "success", nonce: Date.now() };
}

export async function deletePost(postId: string) {
  await requireProfile();
  if (!id.safeParse(postId).success) return;
  const supabase = await createClient();
  const [{ data: post }, { data: replies }] = await Promise.all([
    supabase.from("posts").select("images").eq("id", postId).maybeSingle(),
    supabase.from("post_replies").select("images").eq("post_id", postId),
  ]);
  const { data: deleted } = await supabase.from("posts").delete().eq("id", postId).select("id");
  if (deleted?.length) {
    await removeImages([...(post?.images ?? []), ...(replies ?? []).flatMap((r) => r.images ?? [])]);
  }
  revalidatePath("/");
  redirect("/");
}

export async function deleteReply(replyId: string, postId: string) {
  await requireProfile();
  if (!id.safeParse(replyId).success || !id.safeParse(postId).success) return;
  const supabase = await createClient();
  const { data: deleted } = await supabase.from("post_replies").delete().eq("id", replyId).select("images");
  if (deleted?.length) await removeImages(deleted.flatMap((r) => r.images ?? []));
  revalidatePath(`/communaute/${postId}`);
  revalidatePath("/");
}

/** « Dire bonjour » à un nouveau membre, ou reprendre son bonjour. */
export async function setWave(postId: string, on: boolean) {
  const profile = await requireProfile();
  if (!id.safeParse(postId).success) return;
  const supabase = await createClient();
  if (on) {
    await supabase
      .from("post_waves")
      .upsert({ post_id: postId, user_id: profile.id }, { onConflict: "post_id,user_id", ignoreDuplicates: true });
  } else {
    await supabase.from("post_waves").delete().eq("post_id", postId).eq("user_id", profile.id);
  }
  revalidatePath(`/communaute/${postId}`);
  revalidatePath("/");
}

export async function setPinned(postId: string, pinned: boolean) {
  const profile = await requireProfile();
  if (profile.role !== "admin" || !id.safeParse(postId).success) return;
  const supabase = await createClient();
  await supabase.from("posts").update({ is_pinned: pinned }).eq("id", postId);
  revalidatePath(`/communaute/${postId}`);
  revalidatePath("/");
}
