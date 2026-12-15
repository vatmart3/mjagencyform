/* Types et libellés de la communauté, utilisables côté serveur comme
   dans le navigateur (aucune donnée, aucun accès à la base ici). */

export type Category = "questions" | "reussites" | "annonces" | "bienvenue";
/** Ce qu'un membre peut publier : les arrivées, elles, viennent de la base. */
export type WritableCategory = Exclude<Category, "bienvenue">;

export const CATEGORIES: Record<Category, string> = {
  questions: "Questions",
  reussites: "Réussites",
  annonces: "Annonces",
  bienvenue: "Nouveau membre",
};

export const isCategory = (v: unknown): v is Category =>
  v === "questions" || v === "reussites" || v === "annonces" || v === "bienvenue";

export const LEVELS = ["", "Curieux", "Praticien", "Bâtisseur", "Architecte IA"] as const;

export type Member = {
  id: string;
  first_name: string;
  last_initial: string;
  role: "stagiaire" | "admin";
  level_rank: number;
  avatar_path: string | null;
  headline: string | null;
  bio: string | null;
  last_seen_at: string | null;
};

export type Post = {
  id: string;
  author_id: string;
  category: Category;
  title: string;
  body: string;
  images: string[];
  files: Attachment[];
  is_pinned: boolean;
  member_no: number | null;
  created_at: string;
};

/** Une arrivée, prête à afficher (voir WelcomeCard). */
export type Arrival = {
  postId: string;
  author: Member;
  memberNo: number | null;
  /** Le mot de bienvenue, écrit par la base à l'inscription. */
  body: string;
  when: string;
  createdAt: string;
  replyCount: number;
  waveCount: number;
  /** Les premiers à avoir dit bonjour, hors membre connecté. */
  wavers: Member[];
  waved: boolean;
  mine: boolean;
};

export type Reply = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  images: string[];
  files: Attachment[];
  created_at: string;
};

/** Un membre absent de la vue (compte supprimé) s'affiche ainsi. */
export const FORMER_MEMBER: Member = {
  id: "",
  first_name: "Ancien membre",
  last_initial: "",
  role: "stagiaire",
  level_rank: 0,
  avatar_path: null,
  headline: null,
  bio: null,
  last_seen_at: null,
};

export const displayName = (m: Member) => `${m.first_name} ${m.last_initial}`.trim() || "Membre";

/* ---- Images des messages ---------------------------------------------- */
export const MAX_IMAGES = 4;
/** communaute/<id du membre>/<nom>.<ext> : le chemin d'une image jointe. */
export const IMAGE_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9_-]{1,64}\.(jpg|png|webp|gif)$/;
/** Adresse stable d'une image (route /photo, lien signé derrière). */
export const photoUrl = (path: string) => `/photo?p=${encodeURIComponent(path)}`;

/* ---- PDF joints -------------------------------------------------------- */
export type Attachment = { path: string; name: string; size: number };
export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** communaute/<id du membre>/<nom>.pdf : le chemin d'un PDF joint. */
export const FILE_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9_-]{1,64}\.pdf$/;
/** Ouvre le PDF (route /fichier, lien signé derrière) ; avec `download`, l'enregistre sous son nom. */
export const fileUrl = (f: Attachment, download = false) =>
  `/fichier?p=${encodeURIComponent(f.path)}${download ? `&n=${encodeURIComponent(f.name)}` : ""}`;
/** « 1,2 Mo », « 340 Ko ». */
export const fileSize = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`
    : `${Math.max(1, Math.round(bytes / 1024))} Ko`;

/* ---- Vidéos YouTube ---------------------------------------------------- */
const YOUTUBE =
  /https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/g;
/** Les vidéos YouTube citées dans un texte (2 au plus, sans doublon). */
export function youtubeIds(text: string, max = 2): string[] {
  const ids = [...text.matchAll(YOUTUBE)].map((m) => m[1]);
  return [...new Set(ids)].slice(0, max);
}
/** Miniature publique de la vidéo (servie par YouTube). */
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
