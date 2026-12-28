"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Met le parrainage en pause ou le relance. Les cagnottes déjà gagnées restent. */
export async function setReferralActive(active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("referral_settings").update({ active }).eq("id", 1);
  if (error) console.error("parrainage réglage", error.message);
  revalidatePath("/admin/parrainage");
}
