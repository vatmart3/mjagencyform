import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CopyLinkButton } from "@/components/espace/CopyLinkButton";
import { Icon } from "@/components/espace/Icon";
import { Markdown } from "@/components/espace/Markdown";
import { Progress } from "@/components/espace/Progress";
import { BACK, BOX, BTN, BTN2 } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getFormation, workbookHref } from "@/lib/classroom";
import { siteUrl } from "@/lib/env";
import { SLUG } from "@/lib/format";

export const metadata: Metadata = { title: "Bilan de la formation" };

/** Page de fin : les acquis, le questionnaire de satisfaction, la suite et le parrainage. */
export default async function BilanPage({ params }: PageProps<"/classe/[slug]/bilan">) {
  const profile = await requireProfile();
  const { slug } = await params;
  if (!SLUG.test(slug)) notFound();
  const data = await getFormation(slug, profile.id);
  if (!data || !data.formation.outro) notFound();
  const { formation: f, hasAccess, percent } = data;
  if (!hasAccess) redirect(`/classe/${slug}`);

  const finished = percent === 100;
  const inviteUrl = `${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`;
  const workbook = workbookHref(f);

  return (
    <div>
      <Link href={`/classe/${slug}`} className={BACK}>
        <Icon name="left" size={16} />
        {f.title}
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <article className={`${BOX} rise overflow-hidden`}>
          <header className="relative overflow-hidden bg-ink px-6 py-8 text-white sm:px-8 sm:py-10">
            <span
              aria-hidden="true"
              className="absolute -top-24 -right-16 size-[320px] rounded-full bg-[radial-gradient(circle,rgb(0_113_227/0.5),transparent_70%)]"
            />
            <div className="relative grid gap-3">
              <span className="text-[13px] font-semibold tracking-[0.08em] text-white/70 uppercase">
                {finished ? "Formation terminée" : `Bilan · ${percent} % de la formation`}
              </span>
              <h1 className="text-[clamp(1.6rem,3.2vw,2.2rem)] leading-[1.15] font-semibold tracking-[-0.02em]">
                {f.title}
              </h1>
              {!finished && (
                <div className="max-w-sm">
                  <Progress percent={percent} />
                  {data.nextLesson && (
                    <Link href={`/classe/${slug}/${data.nextLesson.id}`} className="mt-3 inline-flex text-[14px] font-semibold text-[#64b5ff] hover:underline">
                      Reprendre là où il reste des leçons
                    </Link>
                  )}
                </div>
              )}
            </div>
          </header>
          <div className="px-6 py-8 sm:px-8">
            <Markdown source={f.outro!} />
          </div>
        </article>

        <aside className="grid gap-4">
          {f.survey_url && (
            <section className={`${BOX} grid gap-2 p-5`}>
              <h2 className="text-[17px] font-semibold">Votre avis sur la formation</h2>
              <p className="text-[14px] text-muted">Quelques questions pour nous aider à améliorer la formation.</p>
              <a href={f.survey_url} target="_blank" rel="noopener noreferrer" className={`${BTN} mt-1 w-full`}>
                Répondre au questionnaire
                <Icon name="out" size={16} />
              </a>
            </section>
          )}

          <section className={`${BOX} grid gap-2 p-5`}>
            <h2 className="text-[17px] font-semibold">Invitez un commerçant</h2>
            <p className="text-[14px] text-muted">Votre lien de parrainage, à envoyer à un commerçant qui gagnerait du temps lui aussi.</p>
            <CopyLinkButton url={inviteUrl} label="Copier mon lien de parrainage" />
          </section>

          <section className={`${BOX} grid gap-2 p-5`}>
            <h2 className="text-[17px] font-semibold">Une question sur votre agent ?</h2>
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
    </div>
  );
}
