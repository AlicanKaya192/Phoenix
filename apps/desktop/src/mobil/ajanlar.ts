import type { AjanTuru } from "../ortak/ajanlar";

/** The agents a chat can be begun with, or go on with, at the phone. */
export const AJANLAR = ["claude", "codex", "gemini"] as const satisfies readonly AjanTuru[];
export type Ajan = (typeof AJANLAR)[number];
