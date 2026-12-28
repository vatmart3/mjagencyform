import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { bookWorkshop, startPackCheckout } from "@/app/(espace)/classe/achat";
import { BuyForm } from "@/components/espace/BuyForm";
import { DeductionNote } from "@/components/espace/DeductionNote";
import { Icon } from "@/components/espace/Icon";
import { NotifyForm } from "@/components/espace/NotifyForm";
import { PosterArt } from "@/components/espace/Poster";
import { PriceCalculator } from "@/components/espace/PriceCalculator";
import { Reviews } from "@/components/espace/Reviews";
import { SlotWishForm } from "@/components/espace/SlotWishForm";
import { BACK, BOX, BTN, BTN2 } from "@/components/espace/styles";
import type { PublicReview } from "@/lib/avis";
import { posterOf } from "@/lib/catalogue";
import type { getFormation } from "@/lib/classroom";
import { duration, euro } from "@/lib/format";
import type { PackOffer, WorkshopDate } from "@/lib/offres";
import { deduct, type ReferralTerms } from "@/lib/parrainage";
import { TEAM } from "@/lib/team";
import type { SalesCopy } from "@/lib/vente";

type FormationData = NonNullable<Awaited<ReturnType<typeof getFormation>>>;
type ModuleData = FormationData["formation"]["modules"][number];

export const GUARANTEE = "Pas convaincu sous 14 jours ? On vous rembourse.";

const H2 = "text-[clamp(1.35rem,2.6vw,1.7rem)] font-semibold tracking-[-0.02em]";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
const hourFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

/**
 * La page d'une formation pour quelqu'un qui ne l'a pas encore, dans cet
 * ordre : accroche et prix, pour qui / pas pour qui, ce que vous saurez
 * faire, leçon gratuite, programme replié, formateurs, avis, prix et
 * réservation, questions. Sur téléphone, une barre en bas garde le prix
 * et le bouton à portée de pouce.
 */
export function SalesPage({
  data,
  copy,
  notices,
  lessonList,
  previewHref,
  signedIn,
  email,
  onSale,
  canBuy,
  pack,
  workshops,
  reviews,
  signupHref,
  terms,
}: {
  data: FormationData;
  copy: SalesCopy | null;
  notices: ReactNode;
  lessonList: (m: ModuleData) => ReactNode;
  previewHref: string | null;
  signedIn: boolean;
  email: string;
  onSale: boolean;
  canBuy: boolean;
  pack: PackOffer | null;
  workshops: WorkshopDate[];
  reviews: PublicReview[];
  signupHref: string;
  /** Parrainage du membre connecté : déductions affichées et appliquées. */
  terms: ReferralTerms | null;
}) {
  const f = data.formation;
  const price = f.price_online_cents;
  const due = price != null ? deduct(terms, price) : null;
  const hours = f.duration_minutes ? duration(f.duration_minutes) : null;
  const perLesson = price != null && data.total > 0 ? Math.round(price / 100 / data.total) : null;
  const facts = [f.level, hours, `${data.total} leçon${data.total > 1 ? "s" : ""}`].filter(Boolean).join(" · ");
  const nextWorkshop = workshops.find((w) => w.seats_left > 0) ?? null;

  return (
    <div className="grid gap-12 pb-24 md:pb-0">
      <div className="-mb-6 grid gap-2">
        <Link href="/classe" className={BACK}>
          <Icon name="left" size={16} />
          Formations
        </Link>
        <div className="grid gap-2 empty:hidden">{notices}</div>
      </div>

      {/* 1. Accroche et prix */}
      <section className={`${BOX} rise grid overflow-hidden md:grid-cols-[minmax(0,1fr)_360px]`}>
        <div className="grid content-center gap-4 p-6 sm:p-9">
          {f.number != null && <p className="text-[14px] font-semibold text-blue">Formation {f.number}</p>}
          <h1 className="text-[clamp(1.75rem,4.4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.03em] [text-wrap:balance]">
            {f.accroche ?? f.title}
          </h1>
          {f.accroche && <p className="-mt-1 text-[15px] font-medium text-muted">{f.title}</p>}
          <p className="text-[14px] text-faint">{facts}</p>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            {price != null ? (
              <>
                <span className="text-[30px] font-semibold tracking-[-0.02em] tabular-nums">{euro(price)}</span>
                <span className="text-[14px] text-muted">en ligne</span>
                {f.price_onsite_cents != null && (
                  <span className="w-full text-[14px] text-muted sm:w-auto">
                    <span className="hidden sm:inline">· </span>
                    {euro(f.price_onsite_cents)} en présentiel à Sète
                  </span>
                )}
              </>
            ) : (
              <span className="text-[18px] font-semibold">Prix à venir</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <a href="#acces" className={BTN}>
              {canBuy ? "Acheter" : "Voir les prix"}
              <Icon name="arrow" size={16} />
            </a>
            {previewHref && (
              <Link href={previewHref} className={BTN2}>
                <Icon name="play" size={15} />
                Voir la leçon gratuite
              </Link>
            )}
          </div>
        </div>
        <div className="hidden md:block">
          <PosterArt poster={posterOf(f)} lessons={data.total} hours={hours} />
        </div>
      </section>

      {/* 2. Pour qui / pas pour qui */}
      {copy && (
        <section aria-labelledby="pour-qui" className="grid gap-4">
          <h2 id="pour-qui" className={H2}>
            Est-ce pour vous ?
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className={`${BOX} grid content-start gap-3 p-5 sm:p-6`}>
              <h3 className="text-[16px] font-semibold">Oui, si…</h3>
              <ul className="grid gap-2.5">
                {copy.pourQui.map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-soft">
                    <Icon name="check" size={18} className="mt-0.5 flex-none text-blue" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className={`${BOX} grid content-start gap-3 p-5 sm:p-6`}>
              <h3 className="text-[16px] font-semibold">Plutôt non, si…</h3>
              <ul className="grid gap-2.5">
                {copy.pasPourQui.map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] leading-snug text-ink-soft">
                    <span aria-hidden="true" className="mt-[9px] h-0.5 w-3 flex-none rounded bg-faint" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* 3. Ce que vous saurez faire */}
      {(f.resultats.length > 0 || f.subtitle) && (
        <section aria-labelledby="saurez" className="grid gap-4">
          <h2 id="saurez" className={H2}>
            Ce que vous saurez faire
          </h2>
          {f.subtitle && <p className="-mt-2 max-w-[40em] text-[16px] text-muted">{f.subtitle}</p>}
          {f.resultats.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-3">
              {f.resultats.map((r, i) => (
                <li key={r} className={`${BOX} flex items-center gap-3 p-4`}>
                  <span className="grid size-9 flex-none place-items-center rounded-full bg-blue-soft text-[14px] font-semibold text-blue-deep tabular-nums">
                    {i + 1}
                  </span>
                  <span className="text-[15px] font-medium">{r}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 4. Leçon gratuite (seulement si elle est vraiment publiée) */}
      {previewHref && data.previewLesson && (
        <section className={`${BOX} grid gap-4 p-5 sm:flex sm:items-center sm:p-6`}>
          <span className="grid size-12 flex-none place-items-center rounded-full bg-blue text-white">
            <Icon name="play" size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-semibold">Essayez d’abord : une leçon est gratuite</h2>
            <p className="text-[15px] text-muted">{data.previewLesson.title}</p>
          </div>
          <Link href={previewHref} className={`${BTN2} w-full sm:w-auto`}>
            Voir la leçon gratuite
          </Link>
        </section>
      )}

      {/* 5. Programme replié */}
      <section aria-labelledby="programme">
        <details className={`${BOX} group overflow-hidden`}>
          <summary className="flex min-h-[64px] cursor-pointer list-none items-center gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">
              <h2 id="programme" className="text-[18px] font-semibold">
                Le programme
              </h2>
              <span className="block text-[14px] text-muted">
                {data.total} leçons{hours ? ` · environ ${hours}` : ""} · voir le détail
              </span>
            </span>
            <Icon name="down" size={20} className="flex-none text-faint transition-transform group-open:rotate-180" />
          </summary>
          <ol className="grid gap-5 border-t border-[#f0f0f3] px-5 py-5 sm:px-6">
            {f.modules.map((m) => (
              <li key={m.id}>
                <h3 className="text-[16px] font-semibold">{m.title}</h3>
                {m.description && <p className="mt-0.5 text-[14px] text-muted">{m.description}</p>}
                {lessonList(m)}
              </li>
            ))}
          </ol>
        </details>
      </section>

      {/* 6. Formateurs */}
      <section aria-labelledby="formateurs" className="grid gap-4">
        <h2 id="formateurs" className={H2}>
          Vos formateurs
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {TEAM.map((t) => (
            <div key={t.name} className={`${BOX} flex gap-4 p-5`}>
              <Image src={t.photo} alt="" width={64} height={64} className="size-16 flex-none rounded-full object-cover" />
              <div>
                <h3 className="text-[16px] font-semibold">{t.name}</h3>
                <p className="mt-0.5 text-[15px] text-ink-soft">
                  <b className="font-semibold text-ink">{t.role}</b> {t.text}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. Avis (rien tant qu'aucun vrai avis n'est publié) */}
      <Reviews reviews={reviews} />

      {/* 8. Prix et réservation */}
      <section id="acces" aria-labelledby="prix" className="grid scroll-mt-32 gap-4">
        <h2 id="prix" className={H2}>
          Prix et réservation
        </h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {/* En ligne */}
          <div className={`${BOX} grid gap-4 p-5 sm:p-6`}>
            <div>
              <p className="text-[14px] font-semibold text-muted">En ligne, à votre rythme</p>
              <p className="mt-1 text-[32px] font-semibold tracking-[-0.02em] tabular-nums">
                {price != null ? euro(price) : "Prix à venir"}
              </p>
              {perLesson != null && (
                <p className="text-[14px] text-muted">
                  Soit environ {perLesson} € la leçon, accès sans limite de durée.
                </p>
              )}
            </div>
            {canBuy ? (
              <>
                <DeductionNote d={due!} />
                <BuyForm slug={f.slug} label={`Acheter · ${euro(due!.toPay)}`} />
                <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <Icon name="check" size={18} className="flex-none text-blue" />
                  {GUARANTEE}
                </p>
                <p className="text-[13px] text-muted">Paiement sécurisé par Stripe. L’accès s’ouvre dès le paiement confirmé.</p>
              </>
            ) : onSale && price != null && !signedIn ? (
              <>
                <Link href={signupHref} className={`${BTN} w-full`}>
                  Créer mon espace pour acheter
                </Link>
                <p className="flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <Icon name="check" size={18} className="flex-none text-blue" />
                  {GUARANTEE}
                </p>
              </>
            ) : (
              <div className="grid gap-3">
                <p className="rounded-2xl bg-blue-soft px-4 py-3 text-[14px] text-ink-soft">
                  L’achat en ligne ouvrira quand toutes les vidéos de la formation seront prêtes.
                </p>
                <NotifyForm slug={f.slug} kind="ouverture" email={email} label="Prévenez-moi à l’ouverture" />
              </div>
            )}
            {price != null && <PriceCalculator priceCents={price} />}
          </div>

          <div className="grid gap-4">
            {/* Pack Démarrage */}
            {pack && <PackCard pack={pack} from={f.slug} signedIn={signedIn} signupHref={signupHref} terms={terms} />}

            {/* À Sète */}
            <div className={`${BOX} grid gap-4 p-5 sm:p-6`}>
              <div>
                <p className="text-[14px] font-semibold text-muted">En présentiel à Sète, en petit groupe</p>
                <p className="mt-1 text-[24px] font-semibold tabular-nums">
                  {nextWorkshop ? euro(nextWorkshop.price_cents) : f.price_onsite_cents != null ? euro(f.price_onsite_cents) : "Prix à venir"}
                </p>
              </div>
              {workshops.length > 0 ? (
                <ul className="grid gap-3">
                  {workshops.map((w) => (
                    <WorkshopRow key={w.id} w={w} from={f.slug} signedIn={signedIn} signupHref={signupHref} terms={terms} />
                  ))}
                </ul>
              ) : (
                <SlotWishForm slug={f.slug} email={email} />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 9. Questions */}
      <section aria-labelledby="faq" className="grid gap-4">
        <h2 id="faq" className={H2}>
          Vos questions
        </h2>
        <div className={`${BOX} divide-y divide-[#f0f0f3] overflow-hidden`}>
          {faq(f.title, data.total, previewHref != null).map(([q, a]) => (
            <details key={q} className="group">
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center gap-3 px-5 py-3.5 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{q}</span>
                <Icon name="down" size={18} className="flex-none text-faint transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-4 text-[15px] leading-relaxed text-ink-soft">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Barre du bas, sur téléphone */}
      <div className="fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-20 border-t border-[#ececf0] bg-white/95 px-4 py-2.5 backdrop-blur-xl md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1 leading-tight">
            <b className="block text-[17px] tabular-nums">{price != null ? euro(price) : "Prix à venir"}</b>
            <span className="block truncate text-[12px] text-muted">{canBuy ? GUARANTEE : "En ligne ou à Sète"}</span>
          </div>
          <a href="#acces" className="inline-flex h-11 flex-none items-center rounded-full bg-blue px-5 text-[14px] font-semibold text-white">
            {canBuy ? "Acheter" : "Voir les prix"}
          </a>
        </div>
      </div>
    </div>
  );
}

function PackCard({ pack, from, signedIn, signupHref, terms }: { pack: PackOffer; from: string; signedIn: boolean; signupHref: string; terms: ReferralTerms | null }) {
  const due = deduct(terms, pack.price_online_cents);
  return (
    <div id="pack-demarrage" className={`${BOX} grid scroll-mt-32 gap-3 p-5 shadow-[0_0_0_2px_var(--color-blue)] sm:p-6`}>
      <p className="text-[14px] font-semibold text-blue">{pack.title}</p>
      <ul className="grid gap-1.5">
        {pack.formations.map((x) => (
          <li key={x.id} className="flex items-start gap-2 text-[15px] text-ink-soft">
            <Icon name="check" size={18} className="mt-0.5 flex-none text-blue" />
            Formation {x.number} · {x.title}
          </li>
        ))}
      </ul>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[26px] font-semibold tabular-nums">{euro(pack.price_online_cents)}</span>
        {pack.compare_online_cents > pack.price_online_cents && (
          <span className="text-[15px] text-muted">
            au lieu de <s>{euro(pack.compare_online_cents)}</s> en ligne
          </span>
        )}
      </p>
      {pack.price_onsite_cents != null && (
        <p className="-mt-2 text-[14px] text-muted">
          À Sète : {euro(pack.price_onsite_cents)}
          {pack.compare_onsite_cents != null && pack.compare_onsite_cents > pack.price_onsite_cents
            ? ` au lieu de ${euro(pack.compare_onsite_cents)}`
            : ""}
        </p>
      )}
      {pack.onSale ? (
        signedIn ? (
          <>
            <DeductionNote d={due} />
            <BuyForm action={startPackCheckout.bind(null, pack.slug, from)} label={`Acheter le pack · ${euro(due.toPay)}`} />
          </>
        ) : (
          <Link href={signupHref} className={`${BTN} w-full`}>
            Créer mon espace pour acheter
          </Link>
        )
      ) : (
        <p className="text-[13px] text-muted">En vente dès que les deux formations seront prêtes en ligne.</p>
      )}
    </div>
  );
}

function WorkshopRow({ w, from, signedIn, signupHref, terms }: { w: WorkshopDate; from: string; signedIn: boolean; signupHref: string; terms: ReferralTerms | null }) {
  const due = deduct(terms, w.price_cents);
  const start = new Date(w.starts_at);
  const day = dateFmt.format(start);
  return (
    <li className="grid gap-3 rounded-2xl bg-mist p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <b className="text-[15px] first-letter:uppercase">
          {day} · {hourFmt.format(start)}
        </b>
        <span className={`text-[13px] font-semibold ${w.seats_left > 0 ? "text-ink-soft" : "text-danger"}`}>
          {w.seats_left > 0 ? `${w.seats_left} place${w.seats_left > 1 ? "s" : ""} restante${w.seats_left > 1 ? "s" : ""}` : "Complet"}
        </span>
      </div>
      <p className="-mt-2 text-[13px] text-muted">
        {w.location_name}
        {w.address ? `, ${w.address}` : ""} · {duration(w.duration_minutes)}
      </p>
      {w.booked ? (
        <p className="text-[14px] font-semibold text-[#16653a]">Vous êtes inscrit. À bientôt à Sète !</p>
      ) : w.seats_left > 0 ? (
        signedIn ? (
          <>
            <DeductionNote d={due} onMist />
            <BuyForm kind="workshop" onMist action={bookWorkshop.bind(null, w.id, from)} label={`Réserver · ${euro(due.toPay)}`} />
          </>
        ) : (
          <Link href={signupHref} className={`${BTN} w-full`}>
            Créer mon espace pour réserver
          </Link>
        )
      ) : null}
    </li>
  );
}

function faq(title: string, lessons: number, hasPreview: boolean): [string, string][] {
  return [
    [
      "Combien de temps je garde l’accès ?",
      "L’accès est sans limite de durée, tant que la plateforme existe. Si elle devait fermer, vous seriez prévenu par email trois mois avant, pour finir et télécharger vos documents.",
    ],
    [
      "Et si la formation ne me convient pas ?",
      "Écrivez-nous dans les 14 jours après l’achat : on vous rembourse, sans justification. L’accès à la formation est alors fermé.",
    ],
    [
      "Je ne suis pas à l’aise avec l’informatique. C’est pour moi ?",
      `Oui. Les ${lessons} leçons de « ${title} » sont courtes et en français simple. Tout se suit sur téléphone ou sur ordinateur.${hasPreview ? " Le plus simple : regardez la leçon gratuite." : ""}`,
    ],
    [
      "En ligne ou à Sète, quelle différence ?",
      "Le contenu est le même. En ligne, vous avancez à votre rythme. À Sète, vous suivez la formation en petit groupe, avec les formateurs à côté de vous.",
    ],
    ["Puis-je avoir une facture ?", "Oui, un reçu vous est envoyé par email après le paiement. TVA non applicable, article 293 B du CGI."],
  ];
}
