import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CoverTitle, NIGHT } from "@/components/espace/Cahier";
import { CopyLinkButton } from "@/components/espace/CopyLinkButton";
import { Icon } from "@/components/espace/Icon";
import { Markdown, splitItems } from "@/components/espace/Markdown";
import { BACK, BOX, BTN, BTN2 } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getMyReview } from "@/lib/avis";
import { ReviewForm } from "@/components/espace/ReviewForm";
import { getFormation, lessonsOf, workbookHref } from "@/lib/classroom";
import { cahierCover } from "@/lib/covers";
import { siteUrl } from "@/lib/env";
import { duration, SLUG } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Bilan de la formation" };

const GLASS_CARD = "grid content-start gap-1.5 rounded-2xl p-5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] backdrop-blur";

/**
 * Sépare la page de fin en deux : les acquis, puis la partie « Et maintenant ? »
 * (ses cartes sont affichées sur le grand panneau bleu, comme dans le cahier).
 */
function splitOutro(outro: string) {
  const lines = outro.replace(/\r\n?/g, "\n").split("\n");
  const at = lines.findIndex((l) => /^#{1,4}\s+Et maintenant/i.test(l));
  if (at < 0) return { acquis: outro, nextTitle: null, cards: [] as string[][] };
  const rest = lines.slice(at + 1);
  const open = rest.findIndex((l) => /^:::cartes/.test(l));
  const close = open < 0 ? -1 : rest.findIndex((l, i) => i > open && l.trim() === ":::");
  const cards = open < 0 || close < 0 ? [] : splitItems(rest.slice(open + 1, close));
  return { acquis: lines.slice(0, at).join("\n"), nextTitle: lines[at].replace(/^#{1,4}\s+/, ""), cards };
}

/** Page de fin : les acquis, le questionnaire de satisfaction, la suite et le parrainage. */
export default async function BilanPage({ params }: PageProps<"/classe/[slug]/bilan">) {
  const profile = await requireProfile();
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const data = await getFormation(slug, profile.id);
  if (!data) notFound();
  const { formation: f, hasAccess, percent } = data;
  if (!hasAccess) redirect(`/classe/${slug}`);
  const supabase = await createClient();
  const { data: nextFormation } = f.next_formation_id
    ? await supabase
        .from("formations")
        .select("slug, title, subtitle, level, duration_minutes")
        .eq("id", f.next_formation_id)
        .maybeSingle()
    : { data: null };

  const myReview = await getMyReview(f.id, profile.id);
  const finished = percent === 100;
  const inviteUrl = `${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`;
  const workbook = workbookHref(f);
  const cover = cahierCover(f.slug);
  const split = f.outro ? splitOutro(f.outro) : null;
  const nextTitle = split?.nextTitle ?? null;
  // La formation conseillée vient du catalogue : on ne la répète pas si le texte de fin la cite aussi.
  const cards = (split?.cards ?? []).filter((c) => !(nextFormation && /formation suivante/i.test(c[0])));
  const lessons = lessonsOf(f);

  return (
    <div className="grid gap-6">
      <Link href={`/classe/${slug}`} className={`${BACK} -mb-3 justify-self-start`}>
        <Icon name="left" size={16} />
        {f.title}
      </Link>

      <header className={`rise relative overflow-hidden rounded-[28px] px-6 py-9 text-white sm:px-10 sm:py-12 ${NIGHT}`}>
        <div className="relative grid max-w-[640px] gap-4">
          <span className="text-[11px] font-semibold tracking-[0.18em] text-[#4ea1ff] uppercase">
            {finished ? "Formation terminée" : `Bilan · ${percent} % de la formation`}
          </span>
          {cover ? (
            <CoverTitle title={cover.title} className="text-[clamp(2.3rem,6vw,3.6rem)]" />
          ) : (
            <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] leading-[1.1] font-bold tracking-[-0.03em]">
              {f.title}
              <span className="text-blue">.</span>
            </h1>
          )}
          {finished ? (
            <p className="text-[17px] leading-relaxed text-white/75">
              {cover
                ? "Vous avez fait tout le parcours. Votre agent est prêt : faites-le vivre avec votre plan sur 30 jours."
                : "Vous avez fait tout le parcours. Bravo : gardez vos notes et vos réponses, elles restent dans votre espace."}
            </p>
          ) : (
            <div className="grid max-w-sm gap-3">
              <div className="flex items-center gap-3">
                <div
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Progression"
                  className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"
                >
                  <div className="h-full rounded-full bg-[#2f8cff]" style={{ width: `${percent}%` }} />
                </div>
                <span className="text-[13px] font-semibold text-white/80 tabular-nums">{percent} %</span>
              </div>
              {data.nextLesson && (
                <Link href={`/classe/${slug}/${data.nextLesson.id}`} className={`${BTN} justify-self-start`}>
                  Reprendre là où il reste des leçons
                  <Icon name="arrow" size={16} />
                </Link>
              )}
            </div>
          )}
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className={`${BOX} rise px-6 py-7 sm:px-8 sm:py-8`} style={{ "--i": 1 } as React.CSSProperties}>
          {split?.acquis.trim() ? (
            <Markdown source={split.acquis} />
          ) : (
            <>
              <h2 className="text-[22px] font-semibold">Ce que vous avez travaillé</h2>
              <ul className="mt-4 grid gap-2.5">
                {lessons.map((l) => (
                  <li key={l.id} className="flex items-start gap-3 text-[16px] text-ink-soft">
                    <span
                      className={`mt-0.5 grid size-6 flex-none place-items-center rounded-full ${
                        data.completed.has(l.id) ? "bg-blue text-white" : "bg-mist text-faint"
                      }`}
                    >
                      <Icon name="check" size={14} />
                    </span>
                    {l.title}
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>

        <aside className="grid content-start gap-4">
          <section className={`${BOX} rise grid gap-3 p-5`} style={{ "--i": 2 } as React.CSSProperties}>
            <h2 className="text-[17px] font-semibold">Laissez un avis</h2>
            {myReview ? (
              <p className="text-[14px] text-muted">
                Merci, votre avis est bien reçu{myReview.publie ? " et publié" : " : l’équipe le lit avant de le publier"}.
              </p>
            ) : (
              <>
                <p className="text-[14px] text-muted">Deux lignes suffisent. Il aide les commerçants qui hésitent.</p>
                <ReviewForm slug={f.slug} firstName={profile.first_name} />
              </>
            )}
          </section>
          {f.survey_url && (
            <section className={`${BOX} rise grid gap-2 p-5`} style={{ "--i": 2 } as React.CSSProperties}>
              <h2 className="text-[17px] font-semibold">Votre avis sur la formation</h2>
              <p className="text-[14px] text-muted">Quelques questions pour nous aider à améliorer la formation.</p>
              <a href={f.survey_url} target="_blank" rel="noopener noreferrer" className={`${BTN} mt-1 w-full`}>
                Répondre au questionnaire
                <Icon name="out" size={16} />
              </a>
            </section>
          )}
          <section className={`${BOX} rise grid gap-2 p-5`} style={{ "--i": 3 } as React.CSSProperties}>
            <h2 className="text-[17px] font-semibold">{cover ? "Une question sur votre agent ?" : "Une question ?"}</h2>
            <p className="text-[14px] text-muted">Écrivez-nous depuis votre espace MJ FORM.</p>
            <Link href="/" className={`${BTN2} mt-1 w-full`}>
              Écrire à la communauté
            </Link>
            {workbook && (
              <a href={workbook} className={`${BTN2} w-full`}>
                <Icon name="download" size={16} />
                Télécharger le cahier PDF
              </a>
            )}
          </section>
        </aside>
      </div>

      <section
        aria-labelledby="suite"
        className="rise relative overflow-hidden rounded-[28px] bg-[radial-gradient(80%_70%_at_100%_0%,rgb(255_255_255/0.16),transparent_60%),linear-gradient(160deg,#1a86ff_0%,#0062d1_55%,#0050b0_100%)] px-6 py-9 text-white sm:px-10 sm:py-12"
        style={{ "--i": 2 } as React.CSSProperties}
      >
        <span className="text-[11px] font-semibold tracking-[0.18em] text-white/75 uppercase">
          {cover?.outro.eyebrow ?? "MJ FORM"}
        </span>
        <h2 id="suite" className="mt-3 text-[clamp(2.2rem,5.5vw,3.4rem)] leading-none font-bold tracking-[-0.035em]">
          {nextTitle ?? "Et maintenant ?"}
        </h2>

        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {nextFormation && (
            <Link
              href={`/classe/${nextFormation.slug}`}
              className={`${GLASS_CARD} group bg-white/[0.2] transition hover:bg-white/[0.26]`}
            >
              <span className="text-[11px] font-semibold tracking-[0.12em] text-white/75 uppercase">Formation suivante conseillée</span>
              <b className="text-[18px] leading-snug font-semibold">{nextFormation.title}</b>
              {nextFormation.subtitle && <p className="text-[14px] leading-relaxed text-white/85">{nextFormation.subtitle}</p>}
              <span className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-semibold">
                {[nextFormation.level, nextFormation.duration_minutes ? duration(nextFormation.duration_minutes) : null]
                  .filter(Boolean)
                  .join(" · ")}
                <Icon name="arrow" size={16} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          )}
          {cards.map((it, i) => {
            const strong = it[0].startsWith("!");
            const eyebrow = strong ? it[0].slice(1) : it[0];
            return (
              <div key={i} className={`${GLASS_CARD} ${strong ? "bg-white/[0.2]" : "bg-white/[0.1]"}`}>
                <span className="text-[11px] font-semibold tracking-[0.12em] text-white/75 uppercase">{eyebrow}</span>
                {it[1] && <b className="text-[18px] leading-snug font-semibold">{it[1]}</b>}
                {it.slice(2).map((l, j) => (
                  <p key={j} className="text-[14px] leading-relaxed text-white/85">
                    {l}
                  </p>
                ))}
              </div>
            );
          })}
          <div className={`${GLASS_CARD} bg-white/[0.1]`}>
            <span className="text-[11px] font-semibold tracking-[0.12em] text-white/75 uppercase">Parrainage</span>
            <b className="text-[18px] leading-snug font-semibold">Invitez un commerçant</b>
            <p className="text-[14px] leading-relaxed text-white/85">
              Votre lien de parrainage, à envoyer à un commerçant qui gagnerait du temps lui aussi.
            </p>
            <CopyLinkButton
              url={inviteUrl}
              label="Copier mon lien de parrainage"
              className="mt-2 flex h-11 w-full items-center justify-center rounded-full bg-white text-[14px] font-semibold text-blue-deep transition hover:bg-white/90 active:scale-[0.97]"
            />
            <Link href="/parrainage" className="text-center text-[13px] font-medium text-white underline-offset-2 hover:underline">
              Ce que vous y gagnez tous les deux
            </Link>
          </div>
        </div>

        {cover && (
          <p className="mt-10 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-white/20 pt-4 text-[13px] text-white/75">
            <span>{cover.outro.footer}</span>
            <span>{cover.outro.place}</span>
          </p>
        )}
      </section>
    </div>
  );
}
