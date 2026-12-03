/* Types et libellés de la communauté, utilisables côté serveur comme
   dans le navigateur (aucune donnée, aucun accès à la base ici). */

export type Category = "questions" | "reussites" | "annonces";

export const CATEGORIES: Record<Category, string> = {
  questions: "Questions",
  reussites: "Réussites",
  annonces: "Annonces",
};

export const isCategory = (v: unknown): v is Category =>
  v === "questions" || v === "reussites" || v === "annonces";

export const LEVELS = ["", "Curieux", "Praticien", "Bâtisseur", "Architecte IA"] as const;

export type Member = {
  id: string;
  first_name: string;
  last_initial: string;
  role: "stagiaire" | "admin";
  level_rank: number;
  avatar_path: string | null;
  headline: string | null;
  last_seen_at: string | null;
};

export type Post = {
  id: string;
  author_id: string;
  category: Category;
  title: string;
  body: string;
  is_pinned: boolean;
  created_at: string;
};

export type Reply = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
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
  last_seen_at: null,
};

export const displayName = (m: Member) => `${m.first_name} ${m.last_initial}`.trim() || "Membre";
