import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/* =====================================================================
   Une formation est « en vente » quand tout ce qu'elle annonce est prêt :
   - toutes ses leçons sont publiées (au moins une) ;
   - chaque vidéo annoncée (module avec un titre de vidéo, leçon marquée
     « vidéo ») a bien son fichier ou son lien.
   Le prix, lui, peut être affiché avant. Lu avec la clé serveur, car les
   élèves ne voient pas l'adresse des vidéos ; au moindre doute : fermé.
   ===================================================================== */

type Row = {
  modules: {
    video_title: string | null;
    module_videos: { source: string } | { source: string }[] | null;
    lessons: {
      status: string;
      has_video: boolean;
      lesson_contents: { video_path: string | null } | { video_path: string | null }[] | null;
    }[];
  }[];
};

const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

export async function isOnSale(formationId: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from("formations")
    .select("modules(video_title, module_videos(source), lessons(status, has_video, lesson_contents(video_path)))")
    .eq("id", formationId)
    .maybeSingle();
  if (error || !data) {
    if (error) console.error("mise en vente", error.message);
    return false;
  }
  const modules = (data as unknown as Row).modules ?? [];
  const lessons = modules.flatMap((m) => m.lessons ?? []);
  if (lessons.length === 0 || lessons.some((l) => l.status !== "publiee")) return false;
  const filmed = (l: Row["modules"][number]["lessons"][number]) => Boolean(one(l.lesson_contents)?.video_path);
  return modules.every(
    (m) =>
      (!m.video_title || Boolean(one(m.module_videos)?.source) || (m.lessons ?? []).some(filmed)) &&
      (m.lessons ?? []).every((l) => !l.has_video || filmed(l)),
  );
}
