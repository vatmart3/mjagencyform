"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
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
  body: text(1, 8000, "Message"),
});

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

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .insert({ ...parsed.data, author_id: profile.id })
    .select("id")
    .single();
  if (error || !data) return { status: "error", message: "La publication n’a pas abouti. Réessayez dans un instant." };

  revalidatePath("/");
  redirect(`/communaute/${data.id}`);
}

const id = z.uuid();

export async function createReply(postId: string, _: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const parsed = text(1, 4000, "Commentaire").safeParse(formData.get("body") ?? "");
  if (!id.safeParse(postId).success) return { status: "error", message: "Message introuvable." };
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.from("post_replies").insert({ post_id: postId, author_id: profile.id, body: parsed.data });
  if (error) return { status: "error", message: "Le commentaire n’a pas été envoyé. Réessayez dans un instant." };

  revalidatePath(`/communaute/${postId}`);
  revalidatePath("/");
  return { status: "success", nonce: Date.now() };
}

export async function deletePost(postId: string) {
  await requireProfile();
  if (!id.safeParse(postId).success) return;
  const supabase = await createClient();
  await supabase.from("posts").delete().eq("id", postId);
  revalidatePath("/");
  redirect("/");
}

export async function deleteReply(replyId: string, postId: string) {
  await requireProfile();
  if (!id.safeParse(replyId).success || !id.safeParse(postId).success) return;
  const supabase = await createClient();
  await supabase.from("post_replies").delete().eq("id", replyId);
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
