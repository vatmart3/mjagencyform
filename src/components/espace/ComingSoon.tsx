import Link from "next/link";
import { Icon, type IconName } from "@/components/espace/Icon";

/** Section pas encore ouverte : on dit ce qui arrive, sans faux contenu. */
export function ComingSoon({ icon, title, intro, items }: { icon: IconName; title: string; intro: string; items: string[] }) {
  return (
    <div className="rise mx-auto max-w-[640px] rounded-[22px] bg-white px-6 py-10 text-center shadow-[0_0_0_1px_#ececf0,0_8px_24px_-10px_rgb(0_0_0/0.08)] sm:px-10">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-blue-soft text-blue">
        <Icon name={icon} size={26} />
      </span>
      <p className="mt-5 text-[13px] font-medium text-blue">Bientôt dans votre espace</p>
      <h1 className="mt-1.5 text-[clamp(1.6rem,3vw,2rem)] leading-tight font-semibold">{title}</h1>
      <p className="mx-auto mt-3 max-w-[30em] text-[15px] text-muted">{intro}</p>
      <ul className="mx-auto mt-6 grid max-w-[26em] gap-2.5 text-left text-[15px] text-ink-soft">
        {items.map((it) => (
          <li key={it} className="flex gap-3">
            <span aria-hidden="true" className="mt-2 size-[7px] flex-none rounded-full bg-blue" />
            {it}
          </li>
        ))}
      </ul>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-full bg-mist px-5 text-[14px] font-semibold transition hover:bg-[#ebebef] active:scale-[0.97]"
      >
        Retour à la communauté
      </Link>
    </div>
  );
}
