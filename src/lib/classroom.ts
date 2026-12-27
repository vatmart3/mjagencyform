import "server-only";
import { FORMER_MEMBER, membersById, type Member } from "@/lib/community";
import { readBlocks } from "@/lib/blocks";
import { createClient } from "@/lib/supabase/server";
import { PUBLIC_TREE, PUBLISHED, publicDb } from "@/lib/public-read";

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
  /** brouillon : « Bientôt disponible » pour les élèves. */
  status: "brouillon" | "publiee";
};

export type ModuleItem = {
  id: string;
  title: string;
  description: string | null;
  position: number;
  video_title: string | null;
  video_minutes: number | null;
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
  first_module_number: number;
  survey_url: string | null;
  workbook_path: string | null;
  outro: string | null;
  track: Track | null;
  number: number | null;
  level: string | null;
  reflexes: string[];
  next_formation_id: string | null;
  /** Mise en avant dans le catalogue (les autres sont « Bientôt »). */
  en_avant: boolean;
  /** Le problème réglé, affiché en grand ; le titre passe dessous, en petit. */
  accroche: string | null;
  /** Ce qu'on sait faire en sortant (3 lignes). */
  resultats: string[];
  modules: ModuleItem[];
};

export type Track = "socle" | "pro" | "perso";

const TREE = `id, slug, title, subtitle, description, cover_path, is_free, price_online_cents, price_onsite_cents,
  duration_minutes, status, position, first_module_number, survey_url, workbook_path, outro,
  track, number, level, reflexes, next_formation_id, en_avant, accroche, resultats,
  modules(id, title, description, position, video_title, video_minutes,
    lessons(id, module_id, title, summary, position, duration_minutes, has_video, has_slides, is_preview, status))`;

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

function sortTree(f: Formation): Formation {
  return {
    ...f,
    reflexes: f.reflexes ?? [],
    modules: [...(f.modules ?? [])]
      .sort(byPosition)
      .map((m) => ({ ...m, lessons: [...(m.lessons ?? [])].sort(byPosition) })),
  };
}

export const lessonsOf = (f: Formation) => f.modules.flatMap((m) => m.lessons);

/** Numéro affiché d'un module (0 pour un module « Bienvenue »). */
export const moduleNumber = (f: Pick<Formation, "first_module_number">, moduleIndex: number) =>
  moduleIndex + (f.first_module_number ?? 1);

/** « 2.3 » : numéro de module, puis rang de la leçon dans le module (« 3 » sans sections). */
export function lessonNumbers(f: Formation) {
  const map = new Map<string, string>();
  // Sans sections (un seul module) : 1, 2, 3… ; sinon « 2.3 ».
  if (f.modules.length === 1) f.modules[0].lessons.forEach((l, li) => map.set(l.id, String(li + 1)));
  else f.modules.forEach((m, mi) => m.lessons.forEach((l, li) => map.set(l.id, `${moduleNumber(f, mi)}.${li + 1}`)));
  return map;
}

/** Lien de téléchargement du cahier PDF (route qui vérifie l'accès puis signe). */
export const workbookHref = (f: Pick<Formation, "slug" | "workbook_path">) =>
  f.workbook_path ? `/classe/${f.slug}/cahier` : null;

export type VideoSource = { kind: "iframe" | "file"; src: string };

/** Lecteur à utiliser pour un lien vidéo : YouTube et Vimeo en intégré, le reste en fichier. */
export function videoPlayer(url: string): VideoSource {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com"))
      id = u.searchParams.get("v") ?? (/^\/(?:embed|shorts|live)\/([\w-]+)/.exec(u.pathname)?.[1] ?? null);
    if (id && /^[\w-]{6,20}$/.test(id)) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const m = /\/(?:video\/)?(\d+)(?:\/(\w+))?/.exec(u.pathname);
      if (m) return { kind: "iframe", src: `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ""}` };
    }
  } catch {
    /* pas une URL : traité comme fichier */
  }
  return { kind: "file", src: url };
}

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
  /** Dernière leçon ouverte (sinon la première non terminée) : le bouton « Reprendre ». */
  resumeLesson: LessonItem | null;
  previewLesson: LessonItem | null;
  started: boolean;
};

function summarize(
  formation: Formation,
  hasAccess: boolean,
  coverUrl: string | null,
  completed: Set<string>,
  progress: ProgressRow[],
): FormationSummary {
  const lessons = lessonsOf(formation);
  const done = lessons.filter((l) => completed.has(l.id)).length;
  const touched = new Set(progress.map((p) => p.lesson_id));
  const nextLesson = lessons.find((l) => !completed.has(l.id)) ?? lessons[0] ?? null;
  // progress est trié du plus récent au plus ancien.
  const lastOpened = progress.map((p) => lessons.find((l) => l.id === p.lesson_id)).find(Boolean) ?? null;
  return {
    formation,
    coverUrl,
    hasAccess,
    total: lessons.length,
    done,
    percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
    nextLesson,
    resumeLesson: lastOpened ?? nextLesson,
    previewLesson: lessons.find((l) => l.is_preview && l.status === "publiee") ?? null,
    started: lessons.some((l) => touched.has(l.id)),
  };
}

/** Formation lue pour un visiteur : les champs réservés aux membres restent vides. */
const asPublic = (f: Omit<Formation, "survey_url" | "workbook_path" | "outro">): Formation =>
  sortTree({ ...f, survey_url: null, workbook_path: null, outro: null });

/** Le catalogue vu par un visiteur : formations publiées, colonnes publiques, aucun accès. */
async function publicCatalog() {
  const db = publicDb();
  if (!db) return { items: [] as FormationSummary[], resume: null };
  const { data } = await db.from("formations").select(PUBLIC_TREE).eq("status", PUBLISHED).order("position");
  const formations = ((data ?? []) as unknown as Formation[]).map(asPublic);
  const items = await Promise.all(
    formations.map(async (f) => summarize(f, false, await signed(db as unknown as Supabase, f.cover_path), new Set(), [])),
  );
  return { items, resume: null as FormationSummary | null };
}

/** Le catalogue : toutes les formations visibles, avec la progression du membre. */
export async function getCatalog(userId: string | null) {
  if (!userId) return publicCatalog();
  const supabase = await createClient();
  const [{ data }, progress] = await Promise.all([
    supabase.from("formations").select(TREE).order("position"),
    myProgress(supabase, userId),
  ]);
  const formations = ((data ?? []) as Formation[]).map(sortTree);
  const completed = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));

  const items = await Promise.all(
    formations.map(async (f) => {
      const [access, cover] = await Promise.all([formationAccess(supabase, f.id), signed(supabase, f.cover_path)]);
      return summarize(f, access, cover, completed, progress);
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

/** Une formation vue par un visiteur : programme et prix, sans aucun accès. */
async function publicFormation(slug: string) {
  const db = publicDb();
  if (!db) return null;
  const { data } = await db.from("formations").select(PUBLIC_TREE).eq("slug", slug).eq("status", PUBLISHED).maybeSingle();
  if (!data) return null;
  const formation = asPublic(data as unknown as Formation);
  const pub = db as unknown as Supabase;
  const [cover, workshop] = await Promise.all([signed(pub, formation.cover_path), nextWorkshopFor(pub, formation.id)]);
  const none = new Set<string>();
  return { ...summarize(formation, false, cover, none, []), completed: none, opened: none, workshop };
}

export async function getFormation(slug: string, userId: string | null) {
  if (!userId) return publicFormation(slug);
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
  const opened = new Set(progress.map((p) => p.lesson_id));
  return { ...summarize(formation, access, cover, completed, progress), completed, opened, workshop };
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

/** Lien de la vidéo : https tel quel, sinon fichier du bucket privé (lien signé). */
async function videoUrl(supabase: Supabase, source: string | null | undefined) {
  if (!source) return null;
  return /^https:\/\//.test(source) ? source : signed(supabase, source);
}

export type LessonResource = {
  id: string;
  title: string;
  kind: string;
  size_bytes: number | null;
  /** Lien signé (fichier) ou lien externe. */
  url: string;
  external: boolean;
};

/**
 * Une leçon et tout ce qu'il faut pour l'afficher.
 * `asStudent` : aperçu « comme un élève » pour l'équipe — les brouillons
 * restent fermés, comme pour un élève qui a la formation.
 */
export async function getLesson(slug: string, lessonId: string, userId: string, asStudent = false) {
  const base = await getFormation(slug, userId);
  if (!base) return null;
  const all = lessonsOf(base.formation);
  const index = all.findIndex((l) => l.id === lessonId);
  if (index < 0) return null;
  const lesson = all[index];
  const moduleIndex = base.formation.modules.findIndex((m) => m.id === lesson.module_id);
  const mod = base.formation.modules[moduleIndex];

  const supabase = await createClient();
  const [{ data: canRead }, { data: nextFormation }] = await Promise.all([
    supabase.rpc("has_lesson_access", { p_lesson_id: lesson.id }),
    base.formation.next_formation_id
      ? supabase
          .from("formations")
          .select("slug, title, subtitle, level, duration_minutes")
          .eq("id", base.formation.next_formation_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const draft = lesson.status !== "publiee";
  const hasAccess = canRead === true && !(asStudent && draft);

  const common = {
    ...base,
    lesson,
    module: mod,
    moduleIndex,
    index,
    indexInModule: mod.lessons.findIndex((l) => l.id === lesson.id),
    prev: all[index - 1] ?? null,
    next: all[index + 1] ?? null,
    done: base.completed.has(lesson.id),
    draft,
    lessonAccess: hasAccess,
    nextFormation: nextFormation as
      | { slug: string; title: string; subtitle: string | null; level: string | null; duration_minutes: number | null }
      | null,
  };
  if (!hasAccess) return { ...common, content: null };

  // « Reprendre » mène à la dernière leçon ouverte : on note l'ouverture
  // (sans toucher à completed_at). Pas pendant un aperçu de l'équipe.
  const markOpened =
    draft || asStudent
      ? Promise.resolve()
      : supabase
          .from("lesson_progress")
          .upsert(
            { user_id: userId, lesson_id: lesson.id, updated_at: new Date().toISOString() },
            { onConflict: "user_id,lesson_id" },
          )
          .then(({ error }) => error && console.error("ouverture", error.message));

  const [
    { data: content },
    { data: resources },
    { data: note },
    { data: questions },
    { data: responses },
    { data: moduleVideo },
    { data: position },
  ] = await Promise.all([
    supabase
      .from("lesson_contents")
      .select("body, video_path, slides_path, slide_images, essentials, blocks")
      .eq("lesson_id", lesson.id)
      .maybeSingle(),
    supabase
      .from("lesson_resources")
      .select("id, title, kind, file_path, url, size_bytes, position")
      .eq("lesson_id", lesson.id)
      .order("position"),
    supabase.from("lesson_notes").select("content").eq("lesson_id", lesson.id).eq("user_id", userId).maybeSingle(),
    supabase
      .from("lesson_questions")
      .select("id, author_id, body, is_resolved, created_at, lesson_answers(id, author_id, body, created_at)")
      .eq("lesson_id", lesson.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase.from("exercise_responses").select("key, data").eq("formation_id", base.formation.id).eq("user_id", userId),
    supabase.from("module_videos").select("source").eq("module_id", mod.id).maybeSingle(),
    supabase
      .from("lesson_progress")
      .select("video_position_seconds")
      .eq("lesson_id", lesson.id)
      .eq("user_id", userId)
      .maybeSingle(),
    markOpened,
  ]);

  const c = content as {
    body: string | null;
    video_path: string | null;
    slides_path: string | null;
    slide_images: string[];
    essentials: string[] | null;
    blocks: unknown;
  } | null;
  // Vidéo de la leçon ; à défaut, celle du module sur sa première leçon.
  const firstOfModule = mod.lessons[0]?.id === lesson.id;
  const moduleSource = (moduleVideo as { source: string } | null)?.source ?? null;
  type RawResource = { id: string; title: string; kind: string; file_path: string | null; url: string | null; size_bytes: number | null };
  const [video, slidesPdf, slideImages, files] = await Promise.all([
    videoUrl(supabase, c?.video_path || (firstOfModule ? moduleSource : null)),
    signed(supabase, c?.slides_path),
    Promise.all((c?.slide_images ?? []).map((p) => signed(supabase, p))),
    Promise.all(
      ((resources ?? []) as RawResource[]).map(async (r): Promise<LessonResource | null> => {
        const url = r.url ?? (await signed(supabase, r.file_path, true));
        return url ? { id: r.id, title: r.title, kind: r.kind, size_bytes: r.size_bytes, url, external: Boolean(r.url) } : null;
      }),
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
      video: video ? videoPlayer(video) : null,
      /** Une vidéo est prévue pour cette leçon (même si l'adresse manque encore). */
      videoPlanned: Boolean(video || lesson.has_video || (firstOfModule && mod.video_title) || !c?.body?.trim()),
      videoPosition: (position as { video_position_seconds: number } | null)?.video_position_seconds ?? 0,
      essentials: (c?.essentials ?? []).filter((e) => e.trim()),
      blocks: readBlocks(c?.blocks),
      slidesPdf,
      slideImages: slideImages.filter((u): u is string => Boolean(u)),
      resources: files.filter((r): r is LessonResource => Boolean(r)),
      note: (note as { content: string } | null)?.content ?? "",
      responses: Object.fromEntries(
        ((responses ?? []) as { key: string; data: unknown }[]).map((r) => [r.key, r.data]),
      ) as Record<string, unknown>,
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
