import type { Metadata } from "next";
import { MiniTest, type Pick } from "@/components/espace/MiniTest";
import { getCurrentProfile } from "@/lib/auth";
import { getCatalog } from "@/lib/classroom";

export const metadata: Metadata = { title: "Par où commencer ?" };

/** Le mini-test, sans compte : trois questions, une recommandation. */
export default async function ParOuCommencerPage() {
  const profile = await getCurrentProfile();
  const { items } = await getCatalog(profile?.id ?? null);
  const pick = (slug: string): Pick | null => {
    const f = items.find((i) => i.formation.slug === slug)?.formation;
    return f ? { slug: f.slug, title: f.title, accroche: f.accroche, number: f.number } : null;
  };
  return <MiniTest f1={pick("bases-ia-pour-de-vrai")} f3={pick("bases-ia-commerce")} f9={pick("creer-son-agent-ia")} />;
}
