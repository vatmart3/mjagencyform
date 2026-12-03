/* Affiché dès le clic sur une section, le temps que la page arrive :
   le membre voit tout de suite que quelque chose se passe. */
export default function Loading() {
  const block = "rounded-[22px] bg-white shadow-[0_0_0_1px_#ececf0]";
  return (
    <div role="status" aria-label="Chargement" className="animate-pulse">
      <div className="mb-6 grid gap-3">
        <div className="h-9 w-56 rounded-xl bg-[#ebebef]" />
        <div className="h-4 w-full max-w-[34em] rounded-lg bg-[#ebebef]" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-4">
          <div className={`${block} h-40`} />
          <div className={`${block} h-28`} />
          <div className={`${block} h-28`} />
        </div>
        <div className={`${block} hidden h-80 lg:block`} />
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  );
}
