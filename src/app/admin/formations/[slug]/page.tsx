import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminForm } from "@/components/admin/AdminForm";
import { WorkbookUpload } from "@/components/admin/WorkbookUpload";
import { ConfirmButton } from "@/components/espace/ConfirmButton";
import { longDate, SLUG } from "@/lib/format";
import { stripeReady } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { grantAccess, revokeAccess, saveModuleVideo, updateFormation, updatePresentation } from "../actions";

export const metadata: Metadata = { title: "Formation · Back-office" };

const INPUT =
  "h-11 w-full rounded-xl bg-mist px-3.5 text-[16px] text-ink outline-none focus:bg-white focus:shadow-[0_0_0_2px_var(--color-blue)]";
const LABEL = "grid gap-1 text-[0.8125rem] font-medium text-ink-soft";
const CARD = "rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-soft)]";
const SOURCES: Record<string, string> = { achat: "Achat en ligne", manuel: "Ouvert par l’équipe", gratuit: "Gratuit", parrainage: "Parrainage" };

export default async function AdminFormationPage({ params }: PageProps<"/admin/formations/[slug]">) {
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const supabase = await createClient();
  const { data: f } = await supabase
    .from("formations")
    .select(
      "id, slug, title, status, price_online_cents, survey_url, workbook_path, en_avant, accroche, resultats, first_module_number, modules(id, title, position, video_title, video_minutes, module_videos(source), lessons(id, title, position, duration_minutes, is_preview, status))",
    )
    .eq("slug", slug)
    .maybeSingle();
  if (!f) notFound();

  type Mod = {
    id: string;
    title: string;
    position: number;
    video_title: string | null;
    video_minutes: number | null;
    module_videos: { source: string } | { source: string }[] | null;
    lessons: { id: string; title: string; position: number; duration_minutes: number | null; is_preview: boolean; status: string }[];
  };
  const modules = ([...((f.modules ?? []) as Mod[])]).sort((a, b) => a.position - b.position);
  const sourceOf = (m: Mod) => (Array.isArray(m.module_videos) ? m.module_videos[0]?.source : m.module_videos?.source) ?? "";

  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("user_id, source, note, created_at")
    .eq("formation_id", f.id)
    .order("created_at", { ascending: false });
  const rows = (enrollments ?? []) as { user_id: string; source: string; note: string | null; created_at: string }[];
  const { data: people } = rows.length
    ? await supabase.from("profiles").select("id, first_name, last_name, email").in("id", rows.map((r) => r.user_id))
    : { data: [] };
  const who = new Map(((people ?? []) as { id: string; first_name: string; last_name: string; email: string }[]).map((p) => [p.id, p]));

  let workbookPresent = false;
  if (f.workbook_path) {
    const { data: files } = await supabase.storage.from("formations").list(f.id, { search: "cahier.pdf" });
    workbookPresent = Boolean(files?.some((x) => x.name === "cahier.pdf"));
  }

  return (
    <div className="grid gap-6 pt-6 sm:pt-10">
      <div>
        <Link href="/admin/formations" className="text-[0.8125rem] font-medium text-blue hover:underline">
          Formations
        </Link>
        <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">{f.title}</h1>
        <p className="mt-2 text-[0.9375rem] text-muted">
          <Link href={`/classe/${f.slug}`} className="font-medium text-blue hover:underline">
            Voir la formation côté élève
          </Link>
        </p>
      </div>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Publication, prix et questionnaire</h2>
        <AdminForm action={updateFormation.bind(null, f.slug)} className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Statut
              <select name="status" defaultValue={f.status} className={INPUT}>
                <option value="brouillon">Brouillon (visible de l’équipe seulement)</option>
                <option value="publiee">Publiée</option>
              </select>
            </label>
            <label className={LABEL}>
              Prix en ligne (€)
              <input
                name="price"
                inputMode="decimal"
                defaultValue={f.price_online_cents != null ? String(f.price_online_cents / 100).replace(".", ",") : ""}
                placeholder="Vide = prix à venir"
                className={INPUT}
              />
            </label>
          </div>
          <label className={LABEL}>
            Lien du questionnaire de satisfaction (page de fin)
            <input name="survey" type="url" defaultValue={f.survey_url ?? ""} placeholder="https://…" className={INPUT} />
          </label>
          <p className="text-[0.8125rem] text-muted">
            {stripeReady()
              ? "Paiement Stripe configuré : le bouton « Acheter en ligne » apparaît quand un prix est fixé, que toutes les leçons sont publiées et que les vidéos annoncées sont en ligne."
              : "Paiement Stripe pas encore configuré (clés à ajouter dans Vercel) : le prix s’affiche, mais l’achat en ligne reste fermé."}
          </p>
        </AdminForm>
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Présentation dans le catalogue</h2>
        <p className="mt-1 text-[0.875rem] text-muted">
          Une formation « en avant » est présentée en grand. Les autres sont rangées dans « Bientôt », avec seulement leur titre et « Prévenez-moi ».
        </p>
        <AdminForm action={updatePresentation.bind(null, f.slug)} className="mt-4">
          <label className="flex min-h-11 items-center gap-3 text-[0.9375rem] font-medium">
            <input type="checkbox" name="en_avant" value="oui" defaultChecked={f.en_avant} className="size-5 accent-[var(--color-blue)]" />
            Mettre en avant dans le catalogue
          </label>
          <label className={LABEL}>
            Accroche (affichée en grand, le titre passe dessous)
            <input name="accroche" maxLength={160} defaultValue={f.accroche ?? ""} placeholder="Le problème que la formation règle" className={INPUT} />
          </label>
          <label className={LABEL}>
            Ce que l’on sait faire en sortant (une ligne par résultat, 3 conseillés)
            <textarea
              name="resultats"
              rows={3}
              defaultValue={((f.resultats ?? []) as string[]).join("\n")}
              className={`${INPUT} h-auto py-2.5 leading-relaxed`}
            />
          </label>
        </AdminForm>
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Leçons</h2>
        <p className="mt-1 text-[0.875rem] text-muted">
          Titre, durée, vidéo, essentiel, blocs interactifs, ressources, accès et publication : tout se règle leçon par leçon.
        </p>
        <div className="mt-4 grid gap-5">
          {modules.map((m, mi) => (
            <div key={m.id}>
              {modules.length > 1 && (
                <h3 className="mb-1 text-[0.8125rem] font-semibold text-ink-soft">
                  Section {mi + 1} · {m.title}
                </h3>
              )}
              <ol className="divide-y divide-[#f0f0f3]">
                {[...(m.lessons ?? [])]
                  .sort((a, b) => a.position - b.position)
                  .map((l, li) => (
                    <li key={l.id}>
                      <Link
                        href={`/admin/formations/${f.slug}/lecons/${l.id}`}
                        className="-mx-3 flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-mist"
                      >
                        <span className="w-7 shrink-0 text-[0.8125rem] text-faint tabular-nums">
                          {modules.length > 1 ? `${mi + 1}.${li + 1}` : li + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-medium">{l.title}</span>
                        {l.is_preview && (
                          <span className="rounded-full bg-blue-soft px-2 py-0.5 text-[0.75rem] font-semibold text-blue-deep">Gratuite</span>
                        )}
                        {l.status === "brouillon" && (
                          <span className="rounded-full bg-[#fff4e0] px-2 py-0.5 text-[0.75rem] font-semibold text-[#8a5a00]">Brouillon</span>
                        )}
                        <span className="w-14 shrink-0 text-right text-[0.8125rem] text-muted tabular-nums">
                          {l.duration_minutes != null ? `${l.duration_minutes} min` : ""}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Cahier PDF</h2>
        <p className="mt-1 mb-4 text-[0.875rem] text-muted">
          {workbookPresent
            ? "En ligne. Les élèves le téléchargent par un lien signé de 60 secondes, jamais public."
            : "Pas encore déposé : le bouton « Télécharger le cahier PDF » reste caché aux élèves."}
        </p>
        <WorkbookUpload slug={f.slug} formationId={f.id} present={workbookPresent} />
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Vidéos de section (facultatif)</h2>
        <p className="mt-1 text-[0.875rem] text-muted">
          Lien YouTube ou Vimeo (en « non répertorié »), lien direct vers un fichier vidéo, ou chemin dans le stockage privé
          (<code>{f.id}/module-1.mp4</code>, servi par lien signé). Vide = « vidéo bientôt disponible ». L’adresse n’est
          envoyée qu’aux élèves qui ont accès.
        </p>
        <div className="mt-5 grid gap-5">
          {modules.map((m, i) => (
            <AdminForm key={m.id} action={saveModuleVideo.bind(null, f.slug, m.id)} className="border-t border-[#f0f0f3] pt-5">
              <h3 className="text-[0.9375rem] font-semibold">
                Module {i + (f.first_module_number ?? 1)} · {m.title}
              </h3>
              <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                <label className={LABEL}>
                  Titre de la vidéo
                  <input name="title" defaultValue={m.video_title ?? ""} className={INPUT} />
                </label>
                <label className={LABEL}>
                  Durée (min)
                  <input name="minutes" inputMode="numeric" defaultValue={m.video_minutes ?? ""} className={INPUT} />
                </label>
              </div>
              <label className={LABEL}>
                Lien de la vidéo
                <input name="source" defaultValue={sourceOf(m)} placeholder="https://youtu.be/…" className={INPUT} />
              </label>
            </AdminForm>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-[1.125rem] font-semibold">Accès des élèves</h2>
        <p className="mt-1 text-[0.875rem] text-muted">
          Pour les participants en présentiel : la personne crée son compte, puis vous lui ouvrez l’accès ici.
        </p>
        <AdminForm action={grantAccess.bind(null, f.slug)} submitLabel="Ouvrir l’accès" className="mt-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>
              Email du compte
              <input name="email" type="email" required autoComplete="off" className={INPUT} />
            </label>
            <label className={LABEL}>
              Note (facultatif)
              <input name="note" maxLength={200} placeholder="Atelier du 12 décembre" className={INPUT} />
            </label>
          </div>
        </AdminForm>
        <ul className="mt-6 divide-y divide-[#f0f0f3]">
          {rows.length === 0 && <li className="py-3 text-[0.875rem] text-muted">Personne n’a encore accès.</li>}
          {rows.map((r) => {
            const p = who.get(r.user_id);
            return (
              <li key={r.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <b className="block text-[0.9375rem] font-medium">
                    {p ? `${p.first_name} ${p.last_name}`.trim() || p.email : "Compte supprimé"}
                  </b>
                  <span className="block text-[0.8125rem] text-muted">
                    {p?.email} · {SOURCES[r.source] ?? r.source} · {longDate(new Date(r.created_at), { day: "numeric", month: "long", year: "numeric" })}
                    {r.note ? ` · ${r.note}` : ""}
                  </span>
                </span>
                <form action={revokeAccess.bind(null, f.slug, r.user_id)}>
                  <ConfirmButton
                    question="Retirer l’accès à cette formation ?"
                    className="rounded-full px-3 py-2 text-[0.8125rem] font-semibold text-muted hover:bg-mist hover:text-danger"
                  >
                    Retirer
                  </ConfirmButton>
                </form>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
