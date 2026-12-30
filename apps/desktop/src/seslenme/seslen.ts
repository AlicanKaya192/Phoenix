import type { AjanTuru } from "../ortak/ajanlar";

/** The agents that can be called by name; the others belong to no product. */
export const SESLENILENLER = ["claude", "codex", "gemini"] as const satisfies readonly AjanTuru[];
export type Seslenilen = (typeof SESLENILENLER)[number];

export interface Seslenis {
  ajan: Seslenilen;
  /** What is said to it. */
  not: string;
}

const SESLENIS = new RegExp(`^\\s*@(${SESLENILENLER.join("|")})(?=[\\s,:]|$)[\\s,:]*`, "i");

/** Whom a message calls at its beginning, as in "@codex look at this"; `null` when nobody. */
export function seslenis(metin: string): Seslenis | null {
  const [bas, ad] = SESLENIS.exec(metin) ?? [];
  const ajan = SESLENILENLER.find((aday) => aday === ad?.toLowerCase());
  return bas !== undefined && ajan ? { ajan, not: metin.slice(bas.length).trim() } : null;
}

/** Of `ajanlar`, those whose name goes on from the one being written; none once it is written. */
export function adaylar(metin: string, ajanlar: readonly AjanTuru[]): Seslenilen[] {
  const yazilan = /^@([a-z]*)$/i.exec(metin)?.[1]?.toLowerCase();
  return yazilan === undefined
    ? []
    : SESLENILENLER.filter((ajan) => ajanlar.includes(ajan) && ajan.startsWith(yazilan));
}
