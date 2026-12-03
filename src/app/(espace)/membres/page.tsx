import type { Metadata } from "next";
import { ComingSoon } from "@/components/espace/ComingSoon";

export const metadata: Metadata = { title: "Membres" };

export default function MembresPage() {
  return (
    <ComingSoon
      icon="membres"
      title="Membres"
      intro="Les commerçants formés par MJ FORM, et ce qu’ils choisissent de partager."
      items={[
        "Prénom, activité et courte présentation, écrites par chaque membre",
        "Le niveau de maîtrise et les formations suivies",
        "Jamais votre email ni le nom de votre entreprise",
      ]}
    />
  );
}
