import type { Metadata } from "next";
import Link from "next/link";
import { CopyLinkButton } from "@/components/espace/CopyLinkButton";
import { BOX, BTN, BTN2 } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { euro } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Parrainage" };

type Wallet = { signed_up: number; buyers: number; available_cents: number; pending_cents: number; used_cents: number };
type Settings = { active: boolean; welcome_cents: number; reward_cents: number; hold_days: number; min_purchase_cents: number };

/** Mon lien, comment ça marche, ma cagnotte. Seulement des nombres : jamais le nom des filleuls. */
export default async function ParrainagePage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const [{ data: w }, { data: s }] = await Promise.all([
    supabase.rpc("my_referral_wallet").maybeSingle<Wallet>(),
    supabase.from("referral_settings").select("active, welcome_cents, reward_cents, hold_days, min_purchase_cents").maybeSingle<Settings>(),
  ]);
  const wallet = w ?? { signed_up: 0, buyers: 0, available_cents: 0, pending_cents: 0, used_cents: 0 };
  const active = s?.active ?? false;
  const url = `${siteUrl()}/inscription?parrain=${encodeURIComponent(profile.referral_code)}`;
  const text = s
    ? `Je te recommande MJ FORM, des formations à l’IA pour les commerçants. Avec mon lien, ton premier achat coûte ${euro(s.welcome_cents)} de moins, et je gagne ${euro(s.reward_cents)} aussi : ${url}`
    : url;
  const q = encodeURIComponent(text);

  return (
    <div className="mx-auto grid max-w-[800px] gap-6">
      <header>
        <h1 className="text-[clamp(1.7rem,3vw,2.1rem)] font-semibold tracking-[-0.02em]">Parrainage</h1>
        <p className="mt-1.5 max-w-[36em] text-[16px] text-muted">
          {active && s
            ? `Invitez un commerçant : il paie ${euro(s.welcome_cents)} de moins, vous gagnez ${euro(s.reward_cents)}.`
            : "Le parrainage est en pause. Votre cagnotte reste utilisable."}
        </p>
      </header>

      {active && s && (
        <section aria-labelledby="mon-lien" className={`${BOX} rise grid gap-4 p-5 sm:p-7`}>
          <h2 id="mon-lien" className="text-[18px] font-semibold">
            Votre lien
          </h2>
          <p className="rounded-2xl bg-mist px-4 py-3 text-[15px] break-all text-ink-soft select-all">{url}</p>
          <CopyLinkButton url={url} label="Copier mon lien" className={`${BTN} w-full`} />
          <div className="grid grid-cols-3 gap-2">
            <a href={`https://wa.me/?text=${q}`} target="_blank" rel="noopener noreferrer" className={`${BTN2} px-2`}>
              WhatsApp
            </a>
            <a href={`sms:?&body=${q}`} className={`${BTN2} px-2`}>
              SMS
            </a>
            <a href={`mailto:?subject=${encodeURIComponent("Des formations à l’IA pour ton commerce")}&body=${q}`} className={`${BTN2} px-2`}>
              Email
            </a>
          </div>
          <p className="text-[14px] text-muted">
            De vive voix, donnez votre code : <b className="font-semibold text-ink">{profile.referral_code}</b>. Il se saisit dans « Mon
            profil », dans les 30 jours après l’inscription.
          </p>
        </section>
      )}

      <section aria-labelledby="cagnotte" className={`${BOX} rise grid gap-4 p-5 sm:p-7`} style={{ "--i": 1 } as React.CSSProperties}>
        <h2 id="cagnotte" className="text-[18px] font-semibold">
          Votre cagnotte
        </h2>
        <div>
          <p className="text-[40px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{euro(wallet.available_cents)}</p>
          <p className="mt-2 text-[15px] text-muted">
            {wallet.available_cents > 0
              ? "Déduits tout seuls de votre prochain achat."
              : wallet.pending_cents > 0
                ? "Vos premiers gains arrivent."
                : "Elle se remplit quand un commerçant que vous invitez achète."}
          </p>
        </div>
        <dl className="grid gap-x-6 border-t border-[#f0f0f3] sm:grid-cols-2">
          <Row label="En attente" value={euro(wallet.pending_cents)} />
          <Row label="Déjà utilisé" value={euro(wallet.used_cents)} />
          <Row label="Inscrits avec votre lien" value={String(wallet.signed_up)} />
          <Row label="Ont acheté" value={String(wallet.buyers)} />
        </dl>
        {wallet.available_cents > 0 && (
          <Link href="/classe" className={`${BTN2} w-full sm:w-auto sm:justify-self-start`}>
            Voir les formations
          </Link>
        )}
      </section>

      {active && s && (
        <section aria-labelledby="comment" className={`${BOX} rise grid gap-4 p-5 sm:p-7`} style={{ "--i": 2 } as React.CSSProperties}>
          <h2 id="comment" className="text-[18px] font-semibold">
            Comment ça marche
          </h2>
          <ol className="grid gap-3">
            {[
              "Vous envoyez votre lien à un commerçant.",
              `Il crée son compte. Son premier achat, dès ${euro(s.min_purchase_cents)}, coûte ${euro(s.welcome_cents)} de moins.`,
              `${s.hold_days} jours après son achat, ${euro(s.reward_cents)} arrivent dans votre cagnotte. S’il se fait rembourser, rien n’est ajouté.`,
            ].map((t, i) => (
              <li key={t} className="flex items-start gap-3 text-[15px] text-ink-soft">
                <span className="grid size-7 flex-none place-items-center rounded-full bg-blue-soft text-[13px] font-semibold text-blue-deep tabular-nums">
                  {i + 1}
                </span>
                <span className="pt-0.5">{t}</span>
              </li>
            ))}
          </ol>
          <p className="text-[13px] text-muted">
            La cagnotte sert sur la plateforme, dès {euro(s.min_purchase_cents)} d’achat ; elle ne s’échange pas contre de l’argent.{" "}
            <Link href="/cgv#parrainage" className="font-medium text-blue hover:underline">
              Règles complètes
            </Link>
          </p>
        </section>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[#f0f0f3] py-3">
      <dt className="text-[15px] text-muted">{label}</dt>
      <dd className="text-[16px] font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
