/* =====================================================================
   Informations légales de l'éditeur, à un seul endroit : les trois pages
   légales et la case à cocher avant paiement les lisent ici.
   Vendeur : Jérémy Vatuone, comme sur le site vitrine MJ FORM. Le compte
   Stripe qui encaisse doit être au même nom avant d'ouvrir les ventes.
   ===================================================================== */

export const EDITEUR = {
  nom: "Jérémy Vatuone (MJ Agency)",
  marque: "MJ FORM",
  forme: "Micro-entreprise (entrepreneur individuel)",
  siege: "54 rue Marceau, 34200 Sète",
  atelier: "54 rue Marceau, 34200 Sète",
  siret: "992 328 120 00017",
  siren: "992 328 120",
  registre: "Registre national des entreprises (RNE)",
  tva: "TVA non applicable, article 293 B du CGI",
  telephone: "06 11 71 83 68",
  email: "jeremyvatuonepro@gmail.com",
  directeur: "Jérémy Vatuone",
} as const;

/**
 * Médiateur de la consommation (articles L612-1 et suivants du Code de la
 * consommation) : obligatoire pour vendre à des particuliers. À remplir
 * dès l'adhésion à un médiateur ; la section des CGV s'affiche alors.
 */
export const MEDIATEUR: { nom: string; site: string; adresse: string } | null = null;

/** Date de la version en ligne des CGV, enregistrée avec chaque paiement. */
export const CGV_VERSION = "2026-12-28-2";

export const LEGAL_LINKS = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/cgv", label: "CGV" },
  { href: "/confidentialite", label: "Confidentialité" },
] as const;
