import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/espace/Icon";
import { BOX, BTN, BTN2, PILL } from "@/components/espace/styles";
import { getCurrentProfile } from "@/lib/auth";
import { getEvent, getMonth, getUpcoming, type CalEvent, type EventDetail } from "@/lib/calendar";
import { cap1, dayKey, duration, euro, hour, longDate } from "@/lib/format";
import { rsvpLive } from "./actions";

export const metadata: Metadata = { title: "Calendrier" };

const DOW = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];

function parseMonth(v: unknown): [number, number] {
  const m = typeof v === "string" ? /^(\d{4})-(\d{2})$/.exec(v) : null;
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    if (y >= 2024 && y <= 2100 && mo >= 1 && mo <= 12) return [y, mo];
  }
  const [y, mo] = dayKey(new Date()).split("-").map(Number);
  return [y, mo];
}

const monthParam = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const shift = (y: number, m: number, d: number): [number, number] => {
  const t = y * 12 + (m - 1) + d;
  return [Math.floor(t / 12), (t % 12) + 1];
};

export default async function CalendrierPage({ searchParams }: PageProps<"/calendrier">) {
  const profile = await getCurrentProfile();
  const visitor = !profile;
  const sp = await searchParams;
  const [year, month] = parseMonth(sp.mois);
  const mois = monthParam(year, month);

  const [byDay, upcoming] = await Promise.all([getMonth(year, month, visitor), getUpcoming(6, visitor)]);
  const selectedKey = typeof sp.ev === "string" ? sp.ev : (upcoming[0]?.key ?? null);
  const detail = selectedKey ? await getEvent(selectedKey, profile?.id ?? null) : null;

  const first = new Date(Date.UTC(year, month - 1, 1));
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const today = dayKey(new Date());
  const title = cap1(first.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }));
  const [py, pm] = shift(year, month, -1);
  const [ny, nm] = shift(year, month, 1);
  const href = (m: string, ev?: string) => `/calendrier?mois=${m}${ev ? `&ev=${ev}` : ""}`;
  const navBtn = "grid size-10 place-items-center rounded-full bg-mist transition hover:bg-[#ebebef] active:scale-95";

  return (
    <div>
      <header className="mb-6 max-w-[44em]">
        <h1 className="text-[clamp(1.7rem,3vw,2.1rem)] font-semibold tracking-[-0.02em]">Calendrier</h1>
        <p className="mt-1.5 text-[16px] text-muted">
          {visitor
            ? "Les ateliers en présentiel à Sète, en petit groupe."
            : "Les ateliers en présentiel à Sète, en petit groupe, et les lives en ligne réservés aux membres."}
        </p>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={`${BOX} rise p-4 sm:p-5`} aria-label={title}>
          <div className="mb-3.5 flex items-center justify-between gap-3">
            <h2 className="text-[1.35rem] font-semibold">{title}</h2>
            <div className="flex gap-1.5">
              <Link href={href(monthParam(py, pm))} scroll={false} aria-label="Mois précédent" className={navBtn}>
                <Icon name="left" size={18} />
              </Link>
              <Link href={href(monthParam(ny, nm))} scroll={false} aria-label="Mois suivant" className={navBtn}>
                <Icon name="right" size={18} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {DOW.map((d) => (
              <div key={d} className="pb-1 text-center text-[12px] font-semibold text-faint">
                {d}
              </div>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <div key={`o${i}`} aria-hidden="true" />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const d = i + 1;
              const key = `${mois}-${String(d).padStart(2, "0")}`;
              const events = byDay.get(key) ?? [];
              const isToday = key === today;
              return (
                <div
                  key={key}
                  className={`relative flex min-h-[58px] min-w-0 flex-col gap-1 rounded-xl p-1 sm:min-h-[92px] sm:p-1.5 ${
                    isToday ? "bg-blue-soft" : "bg-[#fafafc]"
                  }`}
                >
                  <span
                    className={`grid size-6 place-items-center rounded-full text-[12px] font-semibold tabular-nums ${
                      isToday ? "bg-blue text-white" : "text-ink-soft"
                    }`}
                  >
                    {d}
                  </span>
                  {events.map((e, n) => (
                    <EventChip
                      key={e.key}
                      event={e}
                      href={href(mois, e.key)}
                      selected={e.key === selectedKey}
                      stretch={n === 0}
                    />
                  ))}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-[13px] text-muted">
            <span className="inline-flex items-center gap-2">
              <i className="size-3 rounded-[4px] bg-ink" />
              Atelier en présentiel
            </span>
            {!visitor && <span className="inline-flex items-center gap-2">
              <i className="size-3 rounded-[4px] bg-blue sm:bg-blue-soft sm:shadow-[inset_0_0_0_1px_var(--color-blue)]" />
              Live en ligne
            </span>}
          </div>
        </section>

        <aside className="grid gap-5 lg:sticky lg:top-[148px]">
          {detail ? (
            <Detail event={detail} />
          ) : (
            <div className={`${BOX} p-5 text-[15px] text-muted`}>
              {selectedKey
                ? "Ce rendez-vous n’est plus disponible."
                : "Aucun rendez-vous programmé pour l’instant. Les prochaines dates arriveront ici."}
            </div>
          )}

          <div className={`${BOX} p-5`}>
            <h2 className="mb-2 text-[17px] font-semibold">À venir</h2>
            {upcoming.length === 0 ? (
              <p className="text-[14px] text-muted">Rien de programmé pour le moment.</p>
            ) : (
              <ul className="grid">
                {upcoming.map((u) => {
                  const d = new Date(u.startsAt);
                  return (
                    <li key={u.key}>
                      <Link
                        href={href(dayKey(d).slice(0, 7), u.key)}
                        scroll={false}
                        aria-current={u.key === selectedKey ? "true" : undefined}
                        className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-mist aria-[current]:bg-mist"
                      >
                        <span className="grid w-11 flex-none justify-items-center rounded-xl bg-white py-1 text-[11px] font-semibold text-muted uppercase shadow-[0_0_0_1px_#ececf0]">
                          {longDate(d, { month: "short" }).replace(".", "")}
                          <b className="text-[18px] leading-tight text-ink">{longDate(d, { day: "numeric" })}</b>
                        </span>
                        <span className="min-w-0">
                          <strong className="block truncate text-[15px] font-semibold">{u.title}</strong>
                          <small className="text-[13px] text-faint">
                            {u.kind === "atelier" ? `Présentiel · ${u.place ?? "Sète"}` : "Live en ligne"} · {hour(d)}
                          </small>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function EventChip({
  event: e,
  href,
  selected,
  stretch,
}: {
  event: CalEvent;
  href: string;
  selected: boolean;
  /** Sur téléphone, le premier rendez-vous du jour rend toute la case touchable. */
  stretch: boolean;
}) {
  const atelier = e.kind === "atelier";
  return (
    <Link
      href={href}
      scroll={false}
      title={e.title}
      aria-label={`${e.title}, ${hour(new Date(e.startsAt))}`}
      aria-current={selected ? "true" : undefined}
      className={`block h-1.5 truncate rounded-full text-[12px] font-semibold transition sm:h-auto sm:rounded-md sm:px-1.5 sm:py-0.5 ${
        atelier ? "bg-ink text-white hover:bg-black" : "bg-blue sm:bg-blue-soft sm:text-blue-deep sm:shadow-[inset_0_0_0_1px_var(--color-blue)]"
      } ${selected ? "outline-2 outline-offset-1 outline-blue" : ""} ${e.status === "annule" ? "line-through opacity-50" : ""} ${
        stretch ? "max-sm:after:absolute max-sm:after:inset-0 max-sm:after:rounded-xl max-sm:after:content-['']" : ""
      }`}
    >
      <span className="hidden sm:inline">
        {hour(new Date(e.startsAt))} · {atelier ? "Atelier" : "Live"}
      </span>
    </Link>
  );
}

function Detail({ event: e }: { event: EventDetail }) {
  const start = new Date(e.startsAt);
  const end = new Date(start.getTime() + e.durationMinutes * 60_000);
  // eslint-disable-next-line react-hooks/purity -- composant serveur rendu à chaque requête
  const now = Date.now();
  const past = end.getTime() < now;
  const atelier = e.kind === "atelier";
  const cancelled = e.status === "annule";
  const joinOpen = Boolean(!atelier && e.joinUrl && now >= start.getTime() - 15 * 60_000 && now <= end.getTime());

  let cta: React.ReactNode;
  if (cancelled) {
    cta = <Note>Cet atelier est annulé.</Note>;
  } else if (past) {
    cta = e.replayHref ? (
      <Link href={e.replayHref} className={`${BTN} w-full`}>
        Voir le replay
      </Link>
    ) : (
      <Note>Ce rendez-vous est passé.</Note>
    );
  } else if (atelier) {
    if (e.booking?.status === "confirmee") cta = <Note tone="ok">Votre place est réservée. À bientôt à Sète !</Note>;
    else if (e.booking?.status === "en_attente") cta = <Note>Votre réservation attend son paiement.</Note>;
    else if (e.seatsLeft === 0)
      cta = (
        <button type="button" disabled className={`${BTN} w-full`}>
          Complet
        </button>
      );
    else
      cta = (
        <>
          <button type="button" disabled className={`${BTN} w-full`}>
            Réservation en ligne bientôt
          </button>
          <p className="text-[13px] text-muted">
            Le paiement en ligne ouvre très prochainement. Pour réserver dès maintenant, écrivez à l’équipe dans la
            communauté.
          </p>
        </>
      );
  } else {
    cta = (
      <>
        {joinOpen && (
          <a href={e.joinUrl!} target="_blank" rel="noopener noreferrer" className={`${BTN} w-full`}>
            Rejoindre le live
          </a>
        )}
        <form action={rsvpLive.bind(null, e.id, !e.going)}>
          <button type="submit" className={`${e.going || joinOpen ? BTN2 : BTN} w-full`}>
            {e.going ? (
              <>
                <Icon name="check" size={16} />
                Vous serez là · annuler
              </>
            ) : (
              "Je serai là"
            )}
          </button>
        </form>
        {!joinOpen && e.joinUrl && (
          <p className="text-[13px] text-muted">Le lien pour rejoindre apparaît ici 15 minutes avant le début.</p>
        )}
      </>
    );
  }

  return (
    <div className={`${BOX} rise grid gap-3 p-5`}>
      <span className={`${PILL} justify-self-start ${atelier ? "bg-ink text-white" : "bg-blue-soft text-blue-deep"}`}>
        <Icon name={atelier ? "pin" : "live"} size={13} />
        {atelier ? `Présentiel à ${e.place ?? "Sète"}` : "Live en ligne"}
      </span>
      <h2 className="text-[20px] leading-[1.25] font-semibold">{e.title}</h2>
      {e.theme && <p className="-mt-2 text-[14px] text-faint">{e.theme}</p>}
      {e.description && <p className="text-[15px] whitespace-pre-line text-ink-soft">{e.description}</p>}
      <dl className="grid grid-cols-2 gap-3 border-y border-[#f0f0f3] py-3 text-[14px]">
        <Fact label="Date">{cap1(longDate(start))}</Fact>
        <Fact label="Heure">
          {hour(start)} – {hour(end)}
          <span className="block text-[12px] text-faint">{duration(e.durationMinutes)}</span>
        </Fact>
        <Fact label="Lieu">
          {atelier
            ? e.address
              ? `${e.place}, ${e.address}`
              : `${e.place ?? "Sète"} (adresse envoyée à l’inscription)`
            : "En ligne"}
        </Fact>
        <Fact label="Tarif">{atelier ? (e.priceCents ? euro(e.priceCents) : "Gratuit") : "Inclus pour les membres"}</Fact>
      </dl>
      {atelier && e.capacity && e.seatsLeft != null && !cancelled && !past && (
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#ebebef]">
            <div
              className="h-full rounded-full bg-ink"
              style={{ width: `${Math.round(((e.capacity - e.seatsLeft) / e.capacity) * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-[14px]">
            <b>
              {e.seatsLeft} place{e.seatsLeft > 1 ? "s" : ""} restante{e.seatsLeft > 1 ? "s" : ""}
            </b>{" "}
            sur {e.capacity} — groupe volontairement petit.
          </p>
        </div>
      )}
      {cta}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[12px] font-semibold text-faint">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

function Note({ children, tone }: { children: React.ReactNode; tone?: "ok" }) {
  return (
    <p
      role="status"
      className={`rounded-2xl px-4 py-3 text-[14px] ${tone === "ok" ? "bg-[#e9f7ee] text-[#16653a]" : "bg-mist text-ink-soft"}`}
    >
      {children}
    </p>
  );
}
