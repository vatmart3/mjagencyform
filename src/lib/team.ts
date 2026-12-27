/**
 * Les deux formateurs. Leurs rôles sont écrits UNE fois, ici, et repris
 * tels quels partout (À propos, page de formation) — et mot pour mot sur
 * le site vitrine.
 */
export const TEAM = [
  {
    name: "Jérémy",
    photo: "/equipe/jeremy.webp",
    role: "La technique et les chiffres.",
    text: "Il vous montre comment ça marche, et s’occupe des devis, des factures et des calculs.",
  },
  {
    name: "Matheis",
    photo: "/equipe/matheis.webp",
    role: "Le terrain et la prudence.",
    text: "Il ramène tout à vos clients et à vos ventes, et vous dit ce qu’on ne confie jamais à une IA.",
  },
] as const;

/** En dessous de ce nombre de membres, les compteurs (membres, en ligne, formateurs) restent cachés. */
export const SHOW_COUNTS_FROM = 50;
