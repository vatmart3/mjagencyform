import type { Metadata } from "next";
import { ComingSoon } from "@/components/espace/ComingSoon";

export const metadata: Metadata = { title: "Salle de classe" };

export default function ClassePage() {
  return (
    <ComingSoon
      icon="classe"
      title="Salle de classe"
      intro="Vos formations en ligne, module par module, à votre rythme."
      items={[
        "Les formations auxquelles vous avez accès, avec votre progression",
        "Les leçons en vidéo, les fiches et les exemples à copier",
        "Un quiz à la fin des modules pour valider vos acquis",
      ]}
    />
  );
}
