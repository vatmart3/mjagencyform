/* =====================================================================
   Textes de vente des formations mises en avant : pour qui, pas pour
   qui. Écrits d'après le programme réel de chaque formation, sans
   chiffre ni promesse de gain. Une formation absente d'ici n'affiche
   simplement pas ces blocs. À faire relire par l'équipe.
   ===================================================================== */

export type SalesCopy = {
  pourQui: string[];
  pasPourQui: string[];
};

export const SALES_COPY: Record<string, SalesCopy> = {
  "bases-ia-pour-de-vrai": {
    pourQui: [
      "Vous n’avez jamais utilisé l’IA, ou vous avez essayé sans être convaincu.",
      "Vous voulez savoir quel outil choisir, sans y passer des heures.",
      "Vous voulez des réponses utiles, pas des textes vagues.",
    ],
    pasPourQui: [
      "Vous utilisez déjà l’IA tous les jours avec une méthode qui marche.",
      "Vous cherchez à programmer ou à automatiser : voyez plutôt les formations suivantes.",
    ],
  },
  "bases-ia-commerce": {
    pourQui: [
      "Vous tenez un commerce, un atelier ou une petite entreprise.",
      "Vos soirées partent dans les devis, les mails et les posts.",
      "Vous voulez savoir par quoi commencer, tâche après tâche.",
    ],
    pasPourQui: [
      "Vous n’avez jamais ouvert un outil d’IA : commencez par la formation 1, ou prenez le Pack Démarrage.",
      "Vous cherchez une formation technique sur l’automatisation.",
    ],
  },
  "creer-son-agent-ia": {
    pourQui: [
      "Vos clients vous posent souvent les mêmes questions.",
      "Vous utilisez déjà l’IA et vous voulez aller plus loin.",
      "Vous voulez un assistant testé, avec des règles claires, avant de le montrer à vos clients.",
    ],
    pasPourQui: [
      "Vous débutez avec l’IA : commencez par la formation 1.",
      "Vous voulez un assistant qui décide ou qui paie à votre place : on vous explique pourquoi c’est non.",
    ],
  },
};
