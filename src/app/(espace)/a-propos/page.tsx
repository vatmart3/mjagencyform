import type { Metadata } from "next";
import { ComingSoon } from "@/components/espace/ComingSoon";

export const metadata: Metadata = { title: "À propos" };

export default function AProposPage() {
  return (
    <ComingSoon
      icon="apropos"
      title="À propos de MJ FORM"
      intro="La formation, les formats et l’équipe qui vous accompagne."
      items={[
        "Ce que vous saurez faire à la fin, sans jargon",
        "Les formats : ateliers à Sète, formations en ligne, lives",
        "Jérémy et Matheis, vos formateurs",
      ]}
    />
  );
}
