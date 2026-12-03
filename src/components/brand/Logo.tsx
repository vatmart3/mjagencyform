type LogoProps = {
  className?: string;
  /** Afficher « Espace MJ FORM » à côté du monogramme. */
  withName?: boolean;
};

/** Monogramme « MJ. » — le point est l'unique touche de bleu. */
export function Logo({ className = "", withName = false }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <span
        aria-hidden="true"
        className="font-display text-[1.55rem] leading-none font-bold tracking-[-0.06em] text-ink"
      >
        MJ
        <span className="ml-[0.06em] inline-block size-[0.3em] translate-y-[0.02em] rounded-full bg-blue align-baseline" />
      </span>
      {withName ? (
        <span className="flex flex-col leading-tight">
          <span className="text-[0.8125rem] font-semibold tracking-tight text-ink">Espace MJ FORM</span>
          <span className="text-[0.6875rem] tracking-wide text-faint">Formations IA · Sète</span>
        </span>
      ) : (
        <span className="sr-only">MJ FORM</span>
      )}
    </span>
  );
}
