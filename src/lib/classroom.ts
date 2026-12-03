import "server-only";
import { FORMER_MEMBER, membersById, type Member } from "@/lib/community";
import { createClient } from "@/lib/supabase/server";

/* =====================================================================
   Salle de classe. Tout est lu AU NOM du membre (RLS) :
   - le programme (formations, modules, leçons) est visible de tous les
     membres dès que la formation est publiée ;
   - le contenu (texte, vidéo, diapositives, ressources) n'arrive que si
     has_lesson_access le permet ;
   - les fichiers privés sortent par des liens signés d'une heure.
   ===================================================================== */

const SIGNED_TTL = 60 * 60;

export type LessonItem = {
  id: string;
  module_id: string;
  title: string;
  summary: string | null;
  position: number;
  duration_minutes: number | null;
  has_video: boolean;
  has_slides: boolean;
  is_preview: boolean;
};

export type ModuleItem = {
  id: string;
  title: string;
  description: string | null;
  position: number;
  lessons: LessonItem[];
};

export type Formation = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  cover_path: string | null;
  is_free: boolean;
  price_online_cents: number | null;
  price_onsite_cents: number | null;
  duration_minutes: number | null;
  status: "brouillon" | "publiee";
  position: number;
  modules: ModuleItem[];
};

const TREE = `id, slug, title, subtitle, description, cover_path, is_free, price_online_cents, price_onsite_cents,
  duration_minutes, status, position,
  modules(id, title, description, position,
    lessons(id, module_id, title, summary, position, duration_minutes, has_video, has_slides, is_preview))`;

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

function sortTree(f: Formation): Formation {
  return {
    ...f,
    modules: [...(f.modules ?? [])]
      .sort(byPosition)
      .map((m) => ({ ...m, lessons: [...(m.lessons ?? [])].sort(byPosition) })),
  };
}

export const lessonsOf = (f: Formation) => f.modules.flatMap((m) => m.lessons);

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function formationAccess(supabase: Supabase, id: string) {
  const { data } = await supabase.rpc("has_formation_access", { p_formation_id: id });
  return data === true;
}

async function signed(supabase: Supabase, path: string | null | undefined, download = false) {
  if (!path) return null;
  const { data } = await supabase.storage
    .from("formations")
    .createSignedUrl(path, SIGNED_TTL, download ? { download: true } : undefined);
  return data?.signedUrl ?? null;
}

type ProgressRow = { lesson_id: string; completed_at: string | null; updated_at: string };

async function myProgress(supabase: Supabase, userId: string) {
  const { data } = await supabase
    .from("lesson_progress")
    .select("lesson_id, completed_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  return (data ?? []) as ProgressRow[];
}

export type FormationSummary = {
  formation: Formation;
  coverUrl: string | null;
  hasAccess: boolean;
  total: number;
  done: number;
  percent: number;
  /** Première leçon non terminée (ou la première tout court). */
  nextLesson: LessonItem | null;
  previewLesson: LessonItem | null;
  started: boolean;
};

function summarize(
  formation: Formation,
  hasAccess: boolean,
  coverUrl: string | null,
  completed: Set<string>,
  touched: Set<string>,
): FormationSummary {
  const lessons = lessonsOf(formation);
  const done = lessons.filter((l) => completed.has(l.id)).length;
  return {
    formation,
    coverUrl,
    hasAccess,
    total: lessons.length,
    done,
    percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
    nextLesson: lessons.find((l) => !completed.has(l.id)) ?? lessons[0] ?? null,
    previewLesson: lessons.find((l) => l.is_preview) ?? null,
    started: lessons.some((l) => touched.has(l.id)),
  };
}

/** Le catalogue : toutes les formations visibles, avec la progression du membre. */
export async function getCatalog(userId: string) {
  const supabase = await createClient();
  const [{ data }, progress] = await Promise.all([
    supabase.from("formations").select(TREE).order("position"),
    myProgress(supabase, userId),
  ]);
  const formations = ((data ?? []) as Formation[]).map(sortTree);
  const completed = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const touched = new Set(progress.map((p) => p.lesson_id));

  const items = await Promise.all(
    formations.map(async (f) => {
      const [access, cover] = await Promise.all([formationAccess(supabase, f.id), signed(supabase, f.cover_path)]);
      return summarize(f, access, cover, completed, touched);
    }),
  );

  // « Reprendre » : la formation touchée le plus récemment, si elle n'est pas finie.
  let resume: FormationSummary | null = null;
  for (const p of progress) {
    const item = items.find((i) => i.hasAccess && lessonsOf(i.formation).some((l) => l.id === p.lesson_id));
    if (item) {
      resume = item.done < item.total ? item : null;
      break;
    }
  }
  return { items, resume };
}

/** Prochain atelier présentiel publié lié à une formation (prix et date réels). */
async function nextWorkshopFor(supabase: Supabase, formationId: string) {
  const { data } = await supabase
    .from("workshops")
    .select("id, title, starts_at, price_cents, location_name")
    .eq("formation_id", formationId)
    .eq("status", "publie")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(1)
    .maybeSingle();
  return data as { id: string; title: string; starts_at: string; price_cents: number; location_name: string } | null;
}

export async function getFormation(slug: string, userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("formations").select(TREE).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const formation = sortTree(data as Formation);
  const [access, cover, progress, workshop] = await Promise.all([
    formationAccess(supabase, formation.id),
    signed(supabase, formation.cover_path),
    myProgress(supabase, userId),
    nextWorkshopFor(supabase, formation.id),
  ]);
  const completed = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const touched = new Set(progress.map((p) => p.lesson_id));
  return { ...summarize(formation, access, cover, completed, touched), completed, workshop };
}

export type LessonQuestion = {
  id: string;
  author_id: string;
  body: string;
  is_resolved: boolean;
  created_at: string;
  author: Member;
  answers: { id: string; author_id: string; body: string; created_at: string; author: Member }[];
};

export async function getLesson(slug: string, lessonId: string, userId: string) {
  const base = await getFormation(slug, userId);
  if (!base) return null;
  const all = lessonsOf(base.formation);
  const index = all.findIndex((l) => l.id === lessonId);
  if (index < 0) return null;
  const lesson = all[index];
  const moduleIndex = base.formation.modules.findIndex((m) => m.id === lesson.module_id);
  const mod = base.formation.modules[moduleIndex];

  const supabase = await createClient();
  const { data: canRead } = await supabase.rpc("has_lesson_access", { p_lesson_id: lesson.id });
  const hasAccess = canRead === true;

  const common = {
    ...base,
    lesson,
    module: mod,
    moduleIndex,
    indexInModule: mod.lessons.findIndex((l) => l.id === lesson.id),
    prev: all[index - 1] ?? null,
    next: all[index + 1] ?? null,
    done: base.completed.has(lesson.id),
    lessonAccess: hasAccess,
  };
  if (!hasAccess) return { ...common, content: null };

  const [{ data: content }, { data: resources }, { data: note }, { data: questions }] = await Promise.all([
    supabase
      .from("lesson_contents")
      .select("body, video_path, slides_path, slide_images")
      .eq("lesson_id", lesson.id)
      .maybeSingle(),
    supabase
      .from("lesson_resources")
      .select("id, title, kind, file_path, size_bytes, position")
      .eq("lesson_id", lesson.id)
      .order("position"),
    supabase.from("lesson_notes").select("content").eq("lesson_id", lesson.id).eq("user_id", userId).maybeSingle(),
    supabase
      .from("lesson_questions")
      .select("id, author_id, body, is_resolved, created_at, lesson_answers(id, author_id, body, created_at)")
      .eq("lesson_id", lesson.id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const c = content as { body: string | null; video_path: string | null; slides_path: string | null; slide_images: string[] } | null;
  const [video, slidesPdf, slideImages, files] = await Promise.all([
    signed(supabase, c?.video_path),
    signed(supabase, c?.slides_path),
    Promise.all((c?.slide_images ?? []).map((p) => signed(supabase, p))),
    Promise.all(
      ((resources ?? []) as { id: string; title: string; kind: string; file_path: string; size_bytes: number | null }[]).map(
        async (r) => ({ ...r, url: await signed(supabase, r.file_path, true) }),
      ),
    ),
  ]);

  type RawQuestion = Omit<LessonQuestion, "author" | "answers"> & {
    lesson_answers: { id: string; author_id: string; body: string; created_at: string }[] | null;
  };
  const raw = (questions ?? []) as RawQuestion[];
  const members = await membersById([
    ...raw.map((q) => q.author_id),
    ...raw.flatMap((q) => (q.lesson_answers ?? []).map((a) => a.author_id)),
  ]);
  const member = (id: string) => members.get(id) ?? FORMER_MEMBER;

  return {
    ...common,
    content: {
      body: c?.body?.trim() || null,
      video,
      slidesPdf,
      slideImages: slideImages.filter((u): u is string => Boolean(u)),
      resources: files.filter((r) => r.url),
      note: (note as { content: string } | null)?.content ?? "",
      questions: raw.map(
        (q): LessonQuestion => ({
          id: q.id,
          author_id: q.author_id,
          body: q.body,
          is_resolved: q.is_resolved,
          created_at: q.created_at,
          author: member(q.author_id),
          answers: [...(q.lesson_answers ?? [])]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map((a) => ({ ...a, author: member(a.author_id) })),
        }),
      ),
    },
  };
}
