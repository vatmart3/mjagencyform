import type { Metadata } from "next";
import Link from "next/link";
import { euro } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Formations · Back-office" };

export default async function AdminFormationsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("formations")
    .select("slug, title, status, price_online_cents, position, en_avant")
    .order("position");
  const list = (data ?? []) as { slug: string; title: string; status: string; price_online_cents: number | null; en_avant: boolean }[];

  return (
    <div className="pt-6 sm:pt-10">
      <Link href="/admin" className="text-[0.8125rem] font-medium text-blue hover:underline">
        Back-office
      </Link>
      <h1 className="mt-2 text-[2rem] leading-[1.1] font-semibold">Formations</h1>
      <ul className="mt-8 grid gap-2">
        {list.map((f) => (
          <li key={f.slug}>
            <Link
              href={`/admin/formations/${f.slug}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 shadow-[var(--shadow-soft)] transition hover:shadow-[0_0_0_2px_var(--color-blue)]"
            >
              <span className="font-medium">{f.title}</span>
              <span className="flex items-center gap-3 text-[0.875rem] text-muted">
                {f.en_avant && <span className="rounded-full bg-blue-soft px-2.5 py-1 text-[0.75rem] font-semibold text-blue-deep">En avant</span>}
                {f.price_online_cents != null ? euro(f.price_online_cents) : "Prix à définir"}
                <span
                  className={`rounded-full px-2.5 py-1 text-[0.75rem] font-semibold ${
                    f.status === "publiee" ? "bg-[#e9f7ee] text-[#16653a]" : "bg-mist text-ink-soft"
                  }`}
                >
                  {f.status === "publiee" ? "Publiée" : "Brouillon"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
