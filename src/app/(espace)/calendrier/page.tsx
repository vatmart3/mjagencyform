import type { Metadata } from "next";
import { ComingSoon } from "@/components/espace/ComingSoon";

export const metadata: Metadata = { title: "Calendrier" };

export default function CalendrierPage() {
  return (
    <ComingSoon
      icon="calendrier"
      title="Calendrier"
      intro="Les ateliers à Sète et les lives en ligne, au même endroit."
      items={[
        "Les ateliers en petit groupe, avec les places restantes",
        "Les lives : inscription en un clic, lien de connexion le jour J",
        "Les replays rangés dans la Salle de classe",
      ]}
    />
  );
}
