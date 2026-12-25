import { createContext } from "react";
import type { DocumentChoices } from "../protokol/uretilen/DocumentChoices";
import type { Event } from "../protokol/uretilen/Event";

/** A document an agent wrote beside the chat, as it is now. */
export interface AjanBelgesi {
  kimlik: string;
  surum: number;
  baslik: string;
  /** Markdown. */
  metin: string;
  secenekler: readonly DocumentChoices[];
}

/** The document as its latest version has it; `null` when the chat has none with this id. */
export function belgeyiBul(olaylar: readonly Event[], kimlik: string): AjanBelgesi | null {
  const son = olaylar
    .filter((olay) => olay.type === "document_written" && olay.document_id === kimlik)
    .at(-1);
  return son?.type === "document_written"
    ? {
        kimlik,
        surum: son.version,
        baslik: son.title,
        metin: son.text,
        secenekler: son.choices,
      }
    : null;
}

/** Fixed and in English, as everything Phoenix itself says to an agent. */
export function belgeyeDair({ kimlik, baslik, surum }: AjanBelgesi, yorum: string): string {
  return [
    `[Phoenix] This is about the document "${baslik}" (document ${kimlik}, version ${surum}). ` +
      "Change it there, with write_document.",
    yorum,
  ].join("\n\n");
}

/** What the rows of a chat can do with the panel beside it. */
export interface BelgeIslevleri {
  /** The document that is open there. */
  acik: string | null;
  ac: (kimlik: string) => void;
}

/** `null` where a chat has no panel beside it, as in the control room. */
export const BelgeBaglami = createContext<BelgeIslevleri | null>(null);
