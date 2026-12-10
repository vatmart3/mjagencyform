import type { Formation, Track } from "@/lib/classroom";

/* =====================================================================
   Présentation du catalogue : parcours, filtres et visuel des cartes
   (même gabarit que les affiches : logo MJ. FORM, titre en deux tons,
   quatre tuiles d'icônes dont une bleue).
   ===================================================================== */

export const TRACKS: { id: Track; title: string; lead: string }[] = [
  { id: "socle", title: "Socle commun", lead: "Pour tout le monde, pros comme particuliers." },
  { id: "pro", title: "Parcours Pro", lead: "Gagner un vrai temps au travail." },
  { id: "perso", title: "Parcours Perso", lead: "L’IA dans votre vie de tous les jours." },
];

export const FILTERS = [
  { id: "tout", label: "Tout" },
  { id: "pro", label: "Pro" },
  { id: "perso", label: "Perso" },
  { id: "debutant", label: "Débutant" },
] as const;
export type FilterId = (typeof FILTERS)[number]["id"];

export const REFLEXES = ["Demander", "Contextualiser", "Vérifier", "Protéger", "Réutiliser", "Automatiser"] as const;

/** Niveaux accessibles sans prérequis : le filtre « Débutant ». */
const BEGINNER = /^(débutant|tous niveaux)$/i;
export const isBeginner = (level: string | null) => Boolean(level && BEGINNER.test(level.trim()));

/** Une formation passe-t-elle le filtre ? Le socle commun est pour tous : il reste en Pro comme en Perso. */
export function matches(f: Pick<Formation, "track" | "level">, filter: FilterId) {
  if (filter === "tout") return true;
  if (filter === "debutant") return isBeginner(f.level);
  return f.track === filter || f.track === "socle";
}

export type TileIconName =
  | "doc" | "image" | "chat" | "clock" | "folder" | "mail" | "handshake" | "calendar" | "calendarCheck"
  | "question" | "bag" | "truck" | "sparkles" | "list" | "searchCheck" | "lock" | "scale" | "alert"
  | "copyright" | "star" | "mic" | "globe" | "megaphone" | "pin" | "chart" | "table" | "calculator"
  | "receipt" | "users" | "userPlus" | "listCheck" | "form" | "bell" | "zap" | "layers" | "rocket"
  | "camera" | "shield" | "wallet" | "cart" | "plane" | "book" | "school" | "palette" | "heart" | "pen";

export type Tile = { label: string; icon: TileIconName };
export type Poster = {
  /** Titre en deux tons : noir, puis bleu (avec le point final). */
  title: [string, string];
  tiles: [Tile, Tile, Tile, Tile];
  /** Rang de la tuile bleue (0 à 3). */
  accent: 0 | 1 | 2 | 3;
};

const POSTERS: Record<string, Poster> = {
  "bases-ia-pour-de-vrai": {
    title: ["Les bases de l’IA,", "pour de vrai"],
    tiles: [
      { label: "Questions", icon: "question" },
      { label: "Outils", icon: "sparkles" },
      { label: "Méthode", icon: "list" },
      { label: "Vérifier", icon: "searchCheck" },
    ],
    accent: 2,
  },
  "ia-responsable": {
    title: ["IA responsable", "données, sécurité, droit"],
    tiles: [
      { label: "Données", icon: "lock" },
      { label: "RGPD", icon: "scale" },
      { label: "Arnaques", icon: "alert" },
      { label: "Droits", icon: "copyright" },
    ],
    accent: 0,
  },
  "bases-ia-commerce": {
    title: ["L’IA au quotidien", "dans votre entreprise"],
    tiles: [
      { label: "Devis", icon: "doc" },
      { label: "Posts", icon: "image" },
      { label: "Clients", icon: "chat" },
      { label: "Temps", icon: "clock" },
    ],
    accent: 2,
  },
  "maitriser-claude": {
    title: ["Maîtriser Claude", "au quotidien"],
    tiles: [
      { label: "Projets", icon: "folder" },
      { label: "Documents", icon: "doc" },
      { label: "Mails", icon: "mail" },
      { label: "Clients", icon: "handshake" },
    ],
    accent: 0,
  },
  "ecrire-communiquer-ia": {
    title: ["Écrire et communiquer", "avec l’IA"],
    tiles: [
      { label: "Mails", icon: "mail" },
      { label: "Avis", icon: "star" },
      { label: "Discours", icon: "mic" },
      { label: "Traduire", icon: "globe" },
    ],
    accent: 0,
  },
  "marketing-visibilite-ia": {
    title: ["Marketing et visibilité", "avec l’IA"],
    tiles: [
      { label: "Réseaux", icon: "megaphone" },
      { label: "Visuels", icon: "image" },
      { label: "Google", icon: "pin" },
      { label: "Résultats", icon: "chart" },
    ],
    accent: 0,
  },
  "gestion-administratif-chiffres": {
    title: ["Gestion, administratif", "et chiffres"],
    tiles: [
      { label: "Tableaux", icon: "table" },
      { label: "Compta", icon: "calculator" },
      { label: "Factures", icon: "receipt" },
      { label: "Chiffres", icon: "chart" },
    ],
    accent: 0,
  },
  "manager-organiser-equipe": {
    title: ["Manager et organiser", "son équipe"],
    tiles: [
      { label: "Recruter", icon: "userPlus" },
      { label: "Équipe", icon: "users" },
      { label: "Réunions", icon: "calendar" },
      { label: "Procédures", icon: "listCheck" },
    ],
    accent: 0,
  },
  "creer-son-agent-ia": {
    title: ["Créer vos propres", "agents IA"],
    tiles: [
      { label: "Agenda", icon: "calendarCheck" },
      { label: "Questions", icon: "question" },
      { label: "Ventes", icon: "bag" },
      { label: "Suivi", icon: "truck" },
    ],
    accent: 2,
  },
  "automatiser-son-activite": {
    title: ["Automatiser", "son activité"],
    tiles: [
      { label: "Mails", icon: "mail" },
      { label: "Formulaires", icon: "form" },
      { label: "Alertes", icon: "bell" },
      { label: "Auto", icon: "zap" },
    ],
    accent: 3,
  },
  "solution-ia-sans-coder": {
    title: ["Créer sa solution IA", "sans coder"],
    tiles: [
      { label: "Besoin", icon: "list" },
      { label: "Outils", icon: "layers" },
      { label: "Atelier", icon: "sparkles" },
      { label: "En ligne", icon: "rocket" },
    ],
    accent: 1,
  },
  "premiers-pas-telephone": {
    title: ["Premiers pas avec l’IA", "sur son téléphone"],
    tiles: [
      { label: "Parler", icon: "mic" },
      { label: "Questions", icon: "question" },
      { label: "Photos", icon: "camera" },
      { label: "Réflexes", icon: "shield" },
    ],
    accent: 0,
  },
  "organiser-sa-vie-ia": {
    title: ["Organiser sa vie", "avec l’IA"],
    tiles: [
      { label: "Budget", icon: "wallet" },
      { label: "Repas", icon: "cart" },
      { label: "Planning", icon: "calendar" },
      { label: "Voyages", icon: "plane" },
    ],
    accent: 0,
  },
  "paperasse-demarches": {
    title: ["Paperasse", "et démarches"],
    tiles: [
      { label: "Courriers", icon: "mail" },
      { label: "Rédiger", icon: "pen" },
      { label: "Contrats", icon: "doc" },
      { label: "Faux sites", icon: "alert" },
    ],
    accent: 0,
  },
  "apprendre-creer-transmettre": {
    title: ["Apprendre, créer,", "transmettre"],
    tiles: [
      { label: "Apprendre", icon: "book" },
      { label: "Devoirs", icon: "school" },
      { label: "Créer", icon: "palette" },
      { label: "Mémoire", icon: "heart" },
    ],
    accent: 0,
  },
  "se-proteger-ere-ia": {
    title: ["Se protéger", "à l’ère de l’IA"],
    tiles: [
      { label: "Arnaques", icon: "alert" },
      { label: "Données", icon: "lock" },
      { label: "Enfants", icon: "users" },
      { label: "Que faire", icon: "shield" },
    ],
    accent: 0,
  },
};

/** Visuel de la carte. Une formation ajoutée plus tard reçoit un visuel par défaut. */
export function posterOf(f: Pick<Formation, "slug" | "title">): Poster {
  const known = POSTERS[f.slug];
  if (known) return known;
  const words = f.title.replace(/[.:]+$/, "").split(" ");
  const cut = Math.max(1, Math.ceil(words.length / 2));
  return {
    title: [words.slice(0, cut).join(" "), words.slice(cut).join(" ")],
    tiles: [
      { label: "Comprendre", icon: "sparkles" },
      { label: "Pratiquer", icon: "pen" },
      { label: "Vérifier", icon: "searchCheck" },
      { label: "Réutiliser", icon: "folder" },
    ],
    accent: 1,
  };
}
