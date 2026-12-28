import Link from "next/link";
import { Avatar } from "@/components/espace/Avatar";
import { CopyLinkButton } from "@/components/espace/CopyLinkButton";
import { getSpaceStats } from "@/lib/community";
import { SHOW_COUNTS_FROM } from "@/lib/team";

/** Colonne de droite : la carte de l'espace MJ FORM, chiffres réels. */
export async function SpaceCard({ isAdmin, inviteUrl }: { isAdmin: boolean; inviteUrl: string }) {
  const stats = await getSpaceStats();
  return (
    <aside className="sticky top-[148px] hidden lg:block">
      <div className="overflow-hidden rounded-[22px] bg-white shadow-[0_0_0_1px_#ececf0,0_8px_24px_-10px_rgb(0_0_0/0.08)]">
        <div className="relative grid aspect-[16/8.6] place-items-center overflow-hidden bg-ink">
          <span
            aria-hidden="true"
            className="absolute -right-[50px] -bottom-[90px] size-[220px] rounded-full bg-[radial-gradient(circle,rgb(0_113_227/0.55),transparent_70%)]"
          />
          <span className="relative font-display text-[64px] leading-none font-bold tracking-[-0.07em] text-white">
            MJ<i className="ml-[0.06em] inline-block size-[0.24em] rounded-full bg-[#2b8cff]" />
          </span>
        </div>
        <div className="px-[22px] pt-5 pb-[22px]">
          <h2 className="text-[20px] font-semibold">MJ FORM</h2>
          <p className="mt-0.5 mb-3 text-[13px] text-faint">Espace privé · Sète, Bassin de Thau</p>
          <p className="text-[15px] text-ink-soft">
            L’IA, enfin concrète pour votre commerce. Ateliers en petit groupe à Sète et formations en ligne, sans jargon.
          </p>
          {/* Les compteurs n'apparaissent qu'à partir de 50 membres. */}
          {stats.members >= SHOW_COUNTS_FROM ? (
            <dl className="mt-[18px] mb-3.5 grid grid-cols-3 border-y border-[#f0f0f3] py-3 text-center">
              <Stat value={stats.members} label={stats.members > 1 ? "Membres" : "Membre"} />
              <Stat value={stats.online} label="En ligne" />
              <Stat value={stats.trainers} label={stats.trainers > 1 ? "Formateurs" : "Formateur"} />
            </dl>
          ) : (
            <div className="mt-[18px] mb-3.5 border-t border-[#f0f0f3]" />
          )}
          {stats.faces.length > 0 && (
            <div className="mb-4 flex pl-2">
              {stats.faces.map((m) => (
                <span key={m.id} className="-ml-2">
                  <Avatar member={m} size="sm" badge={false} ring />
                </span>
              ))}
            </div>
          )}
          {isAdmin ? (
            <Link
              href="/admin"
              className="flex h-11 w-full items-center justify-center rounded-full bg-mist text-[14px] font-semibold transition hover:bg-[#ebebef] active:scale-[0.97]"
            >
              Back-office
            </Link>
          ) : (
            <div className="grid gap-2 text-center">
              <CopyLinkButton url={inviteUrl} label="Inviter un commerçant" />
              <Link href="/parrainage" className="text-[13px] font-medium text-blue hover:underline">
                Parrainage : mon lien et ma cagnotte
              </Link>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="[&+div]:border-l [&+div]:border-[#f0f0f3]">
      <dt className="sr-only">{label}</dt>
      <dd className="font-display text-[20px] leading-tight font-semibold">{value}</dd>
      <span aria-hidden="true" className="text-[12px] text-muted">
        {label}
      </span>
    </div>
  );
}
