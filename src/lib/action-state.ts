/** État renvoyé par les actions de formulaire (useActionState). */
export type ActionState = { status: "idle" | "error" | "success"; message?: string; nonce?: number };
