/* Mise en forme commune (serveur et navigateur) : euros, durées, dates
   à l'heure de Sète. Aucune donnée ici. */

export const TZ = "Europe/Paris";

export function euro(cents: number): string {
  return (cents / 100).toLocaleString("fr-FR", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

/** 45 → « 45 min », 180 → « 3 h », 150 → « 2 h 30 » */
export function duration(minutes: number | null | undefined): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** « 2026-12-04 » pour une date donnée, à l'heure de Paris. */
export const dayKey = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: TZ });

/** « 19 h », « 19 h 30 » */
export const hour = (d: Date) =>
  d
    .toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" })
    .replace(":00", " h")
    .replace(":", " h ");

export const cap1 = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const longDate = (d: Date, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  d.toLocaleDateString("fr-FR", { timeZone: TZ, ...opts });

export function fileSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
