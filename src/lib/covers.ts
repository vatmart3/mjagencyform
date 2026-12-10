/* =====================================================================
   Habillage « cahier » d'une formation : reprend la couverture et les
   pages de module du cahier PDF (textes mot pour mot). Une formation
   sans entrée ici garde la présentation standard.
   ===================================================================== */

export type CahierCover = {
  /** Surtitre de la couverture. */
  eyebrow: string;
  /** Titre en deux temps : la fin est mise en bleu, suivie d'un point bleu. */
  title: [string, string];
  /** Carte inclinée de la couverture. */
  card: { eyebrow: string; title: string; text: string };
  /** Bas de couverture. */
  meta: string;
  edition: string;
  /** Mention complémentaire des pages de module (clé : numéro de module). */
  modules: Record<number, string>;
  /** « Les repères du cahier » (page 2 du PDF). */
  guide: { intro: string; steps: { title: string; text: string }[] };
  /** Page de fin « Et maintenant ? ». */
  outro: { eyebrow: string; footer: string; place: string };
};

const COVERS: Record<string, CahierCover> = {
  "creer-son-agent-ia": {
    eyebrow: "MJ FORM · Cahier de formation · Niveau 2",
    title: ["Créer vos propres", "agents IA"],
    card: {
      eyebrow: "Fiche de poste",
      title: "Votre agent d’accueil",
      text: "Répond aux clients 24 h/24, ne s’invente rien, passe la main quand il faut.",
    },
    meta: "5 modules · 3 ateliers · 6 prompts prêts à copier",
    edition: "Édition décembre 2026",
    modules: { 2: "Atelier 1", 3: "Atelier 2", 4: "Atelier 3" },
    guide: {
      intro:
        "Ce cahier reprend toute la formation « Créer son agent IA ». Vous pouvez le suivre seul : chaque fiche explique quoi faire, où cliquer, quoi copier et comment savoir que c’est réussi.",
      steps: [
        {
          title: "Regardez la vidéo",
          text: "Chaque module commence par sa vidéo dans votre espace MJ FORM. Le bloc ▶ vous indique laquelle.",
        },
        {
          title: "Lisez la fiche",
          text: "Les fiches sont numérotées comme les leçons de l’espace en ligne : la fiche 2.3 correspond à la leçon 2.3.",
        },
        {
          title: "Faites l’exercice",
          text: "Les blocs « À faire » et les cases à cocher vous guident. Ne passez pas au module suivant sans avoir fini.",
        },
      ],
    },
    outro: {
      eyebrow: "MJ FORM · Une branche de MJ Agency",
      footer: "Une question sur votre agent ? Écrivez-nous depuis votre espace MJ FORM.",
      place: "Sète · Bassin de Thau",
    },
  },
};

export function cahierCover(slug: string): CahierCover | null {
  return COVERS[slug] ?? null;
}
