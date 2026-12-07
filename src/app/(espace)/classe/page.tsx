import type { Metadata } from "next";
import Link from "next/link";
import { MiniCover } from "@/components/espace/Cahier";
import { cahierCover } from "@/lib/covers";
import { FormationCover } from "@/components/espace/FormationCover";
import { Icon } from "@/components/espace/Icon";
import { Progress } from "@/components/espace/Progress";
import { BOX, PILL } from "@/components/espace/styles";
import { requireProfile } from "@/lib/auth";
import { getCatalog, type FormationSummary } from "@/lib/classroom";
import { duration, euro } from "@/lib/format";

export const metadata: Metadata = { title: "Salle de classe" };

export default async function ClassePage() {
  const profile = await requireProfile();
  const { items, resume } = await getCatalog(profile.id);

  return (
    <div>
      <header className="mb-6 max-w-[42em]">
        <h1 className="text-[clamp(1.7rem,3vw,2.1rem)] font-semibold tracking-[-0.02em]">Salle de classe</h1>
        <p className="mt-1.5 text-[16px] text-muted">
          Vos formations en ligne, module après module. Celles que vous n’avez pas encore restent visibles : le
          programme, pas le contenu.
        </p>
      </header>

      {resume?.resumeLesson && (
        <Link
          href={`/classe/${resume.formation.slug}/${resume.resumeLesson.id}`}
          className={`${BOX} rise group mb-6 flex flex-wrap items-center gap-4 px-5 py-4 transition hover:-translate-y-0.5`}
        >
          <span className="grid size-11 place-items-center rounded-full bg-blue text-white">
            <Icon name="play" size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <small className="block text-[13px] font-semibold text-blue">Reprendre où vous en étiez</small>
            <b className="block truncate text-[16px]">{resume.resumeLesson.title}</b>
            <span className="block truncate text-[13px] text-faint">{resume.formation.title}</span>
          </span>
          <span className="w-full sm:w-44">
            <Progress percent={resume.percent} />
          </span>
        </Link>
      )}

      {items.length === 0 ? (
        <div className={`${BOX} px-6 py-12 text-center`}>
          <h2 className="text-[19px] font-semibold">Les formations arrivent.</h2>
          <p className="mx-auto mt-2 max-w-[32em] text-[15px] text-muted">
            Jérémy et Matheis préparent le programme. Il apparaîtra ici dès sa publication.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, i) => (
            <FormationCard key={item.formation.id} item={item} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}

function FormationCard({ item, index }: { item: FormationSummary; index: number }) {
  const { formation: f, hasAccess } = item;
  const cover = cahierCover(f.slug);
  return (
    <Link
      href={`/classe/${f.slug}`}
      style={{ "--i": index } as React.CSSProperties}
      className={`${BOX} rise group flex flex-col overflow-hidden transition-[box-shadow,transform] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_#e5e5ea,0_22px_44px_-16px_rgb(0_0_0/0.2)]`}
    >
      {cover && !item.coverUrl ? (
        <MiniCover cover={cover} locked={!hasAccess} />
      ) : (
        <FormationCover index={f.position - 1} url={item.coverUrl} slug={f.slug} locked={!hasAccess} priority={index < 3} />
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex flex-wrap gap-1.5">
          {f.status === "brouillon" && <span className={`${PILL} bg-[#fff4e0] text-[#8a5a00]`}>Brouillon</span>}
          {f.is_free && <span className={`${PILL} bg-blue-soft text-blue-deep`}>Offerte</span>}
          {!hasAccess && item.previewLesson && <span className={`${PILL} bg-mist text-ink`}>Leçon d’essai ouverte</span>}
        </div>
        <h2 className="text-[18px] leading-[1.3] font-semibold">{f.title}</h2>
        {f.subtitle && <p className="text-[15px] text-muted">{f.subtitle}</p>}
        <p className="flex flex-wrap gap-x-3 text-[13px] text-faint">
          <span>
            {item.total} leçon{item.total > 1 ? "s" : ""}
          </span>
          {f.duration_minutes ? <span>{duration(f.duration_minutes)}</span> : null}
        </p>
        <div className="mt-auto pt-2">
          {hasAccess ? (
            <Progress percent={item.percent} />
          ) : (
            <p className="flex items-center justify-between gap-3 border-t border-[#f0f0f3] pt-3 text-[14px]">
              <span className="text-muted">En ligne</span>
              <b>{f.price_online_cents != null ? euro(f.price_online_cents) : "Prix à venir"}</b>
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

