"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/* Validation des avis par l'équipe. La base refuse de publier un avis
   sans l'accord de son auteur (contrainte avis_publie_avec_accord). */

export async function setReviewPublished(id: string, publie: boolean) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("avis").update({ publie }).eq("id", id);
  if (error) console.error("avis publication", error.message);
  revalidatePath("/admin/avis");
  revalidatePath("/classe", "layout");
}

export async function deleteReview(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const supabase = await createClient();
  await supabase.from("avis").delete().eq("id", id);
  revalidatePath("/admin/avis");
  revalidatePath("/classe", "layout");
}
