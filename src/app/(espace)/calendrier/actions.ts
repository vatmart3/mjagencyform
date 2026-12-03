"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/* « Je serai là » pour un live. La RLS n'accepte l'inscription qu'à un
   live publié, pas encore terminé, et seulement pour soi. */

export async function rsvpLive(liveId: string, going: boolean) {
  const profile = await requireProfile();
  if (!z.uuid().safeParse(liveId).success) return;
  const supabase = await createClient();
  const { error } = going
    ? await supabase.from("live_rsvps").upsert({ live_id: liveId, user_id: profile.id }, { onConflict: "live_id,user_id", ignoreDuplicates: true })
    : await supabase.from("live_rsvps").delete().eq("live_id", liveId).eq("user_id", profile.id);
  if (error) console.error("inscription live", error.message);
  revalidatePath("/calendrier");
}
