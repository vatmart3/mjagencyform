"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Marque une demande « Prévenez-moi » comme traitée (email envoyé), ou la remet en attente. */
export async function markAlert(id: string, done: boolean) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const supabase = await createClient();
  await supabase.from("alertes").update({ prevenu_le: done ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/admin/alertes");
}

export async function deleteAlert(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;
  const supabase = await createClient();
  await supabase.from("alertes").delete().eq("id", id);
  revalidatePath("/admin/alertes");
}
