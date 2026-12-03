/** Barre de progression fine, avec le pourcentage. */
export function Progress({ percent, label = true }: { percent: number; label?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progression"
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#ebebef]"
      >
        <div className="h-full rounded-full bg-blue transition-[width] duration-700" style={{ width: `${percent}%` }} />
      </div>
      {label && <span className="text-[13px] font-semibold text-muted tabular-nums">{percent} %</span>}
    </div>
  );
}
