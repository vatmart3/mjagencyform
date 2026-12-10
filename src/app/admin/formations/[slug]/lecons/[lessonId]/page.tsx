import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonEditor, type EditorResource } from "@/components/admin/LessonEditor";
import { readBlocks } from "@/lib/blocks";
import { SLUG, UUID } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Leçon · Back-office" };

type Row = { id: string; title: string; position: number };
type Mod = { id: string; title: string; position: number; lessons: Row[] };

export default async function AdminLessonPage({ params }: PageProps<"/admin/formations/[slug]/lecons/[lessonId]">) {
  const { slug, lessonId } = await params;
  if (!SLUG.test(slug) || !UUID.test(lessonId)) notFound();
  const supabase = await createClient();
  const { data: f } = await supabase
    .from("formations")
    .select("id, slug, title, modules(id, title, position, lessons(id, title, position))")
    .eq("slug", slug)
    .maybeSingle();
  if (!f) notFound();
  const modules = ([...((f.modules ?? []) as Mod[])]).sort((a, b) => a.position - b.position);
  const order = modules.flatMap((m) => [...m.lessons].sort((a, b) => a.position - b.position).map((l) => ({ ...l, module: m })));
  const index = order.findIndex((l) => l.id === lessonId);
  if (index < 0) notFound();

  const [{ data: lesson }, { data: content }, { data: res }] = await Promise.all([
    supabase.from("lessons").select("id, title, duration_minutes, is_preview, status").eq("id", lessonId).single(),
    supabase.from("lesson_contents").select("video_path, essentials, blocks, body").eq("lesson_id", lessonId).maybeSingle(),
    supabase
      .from("lesson_resources")
      .select("id, title, kind, size_bytes, url")
      .eq("lesson_id", lessonId)
      .order("position"),
  ]);
  if (!lesson) notFound();
  const prev = order[index - 1];
  const next = order[index + 1];
  const nav = "inline-flex min-h-11 items-center rounded-full px-3 text-[0.875rem] font-medium text-blue hover:bg-blue-soft";

  return (
    <div className="grid gap-6 pt-6 sm:pt-10">
      <div>
        <p className="flex flex-wrap items-center gap-x-1 text-[0.8125rem] font-medium">
          <Link href="/admin/formations" className="text-blue hover:underline">
            Formations
          </Link>
          <span className="text-faint">/</span>
          <Link href={`/admin/formations/${f.slug}`} className="text-blue hover:underline">
            {f.title}
          </Link>
        </p>
        <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">
          Leçon {index + 1} · {lesson.title}
        </h1>
        {modules.length > 1 && <p className="mt-1 text-[0.9375rem] text-muted">Section : {order[index].module.title}</p>}
        <nav aria-label="Leçons voisines" className="mt-3 -ml-3 flex flex-wrap gap-1">
          {prev && (
            <Link href={`/admin/formations/${f.slug}/lecons/${prev.id}`} className={nav}>
              ← Leçon précédente
            </Link>
          )}
          {next && (
            <Link href={`/admin/formations/${f.slug}/lecons/${next.id}`} className={nav}>
              Leçon suivante →
            </Link>
          )}
        </nav>
      </div>
      <LessonEditor
        key={lesson.id}
        slug={f.slug}
        formationId={f.id}
        lesson={{
          id: lesson.id,
          title: lesson.title,
          minutes: lesson.duration_minutes,
          video: content?.video_path ?? "",
          essentials: (content?.essentials as string[] | null) ?? [],
          blocks: readBlocks(content?.blocks),
          isPreview: lesson.is_preview,
          status: lesson.status === "brouillon" ? "brouillon" : "publiee",
          hasBody: Boolean(content?.body?.trim()),
        }}
        resources={(res ?? []) as EditorResource[]}
      />
    </div>
  );
}
