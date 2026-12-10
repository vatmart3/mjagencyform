import { z } from "zod";

/* =====================================================================
   Blocs interactifs d'une leçon (lesson_contents.blocks, JSON).
   Définis dans le back-office, dans l'ordre d'affichage.
   ===================================================================== */

export const BLOCK_ID = /^[a-z0-9]{1,12}$/;

const text = (max: number) => z.string().trim().max(max);

const promptBlock = z.object({
  id: z.string().regex(BLOCK_ID),
  type: z.literal("prompt"),
  title: text(120).default(""),
  text: text(6000).min(1),
});

const quizBlock = z.object({
  id: z.string().regex(BLOCK_ID),
  type: z.literal("quiz"),
  title: text(120).default(""),
  questions: z
    .array(
      z.object({
        q: text(400).min(1),
        choices: z.array(text(200).min(1)).min(2).max(5),
        answer: z.number().int().min(0).max(4),
        explain: text(800).default(""),
      }),
    )
    .min(1)
    .max(3),
});

const todoBlock = z.object({
  id: z.string().regex(BLOCK_ID),
  type: z.literal("afaire"),
  title: text(120).default(""),
  text: text(4000).min(1),
  checklist: z.array(text(200).min(1)).max(10).default([]),
});

const spaceBlock = z.object({
  id: z.string().regex(BLOCK_ID),
  type: z.literal("espace"),
  title: text(120).default(""),
  prompt: text(1000).min(1),
  placeholder: text(200).default(""),
});

export const blockSchema = z.discriminatedUnion("type", [promptBlock, quizBlock, todoBlock, spaceBlock]);
export const blocksSchema = z.array(blockSchema).max(12);

export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block["type"];
export type QuizBlock = z.infer<typeof quizBlock>;

export const BLOCK_LABELS: Record<BlockType, string> = {
  prompt: "Prompt à copier",
  quiz: "Mini-quiz",
  afaire: "À faire",
  espace: "Mon espace",
};

/** Lit les blocs enregistrés, en ignorant ceux qui ne sont plus valides
    (jamais d'erreur à l'affichage). */
export function readBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return [];
  const out: Block[] = [];
  for (const b of raw) {
    const p = blockSchema.safeParse(b);
    if (p.success && (p.data.type !== "quiz" || p.data.questions.every((q) => q.answer < q.choices.length))) out.push(p.data);
  }
  return out;
}

/** Clé d'enregistrement de la réponse d'un élève à un bloc. */
export const blockKey = (lessonId: string, blockId: string) => `b:${lessonId}:${blockId}`;
