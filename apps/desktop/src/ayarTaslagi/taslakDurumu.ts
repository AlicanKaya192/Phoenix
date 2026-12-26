import { createContext } from "react";
import type { CanliSayfa } from "../ayarlar/Ayarlar";
import type { DraftAnswer } from "../protokol/uretilen/DraftAnswer";
import type { DraftOutcome } from "../protokol/uretilen/DraftOutcome";
import type { DraftRow } from "../protokol/uretilen/DraftRow";
import type { Event } from "../protokol/uretilen/Event";
import type { LockedArea } from "../protokol/uretilen/LockedArea";
import type { LookChoice } from "../protokol/uretilen/LookChoice";
import type { SimdikiGorunum } from "./useGorunumDurumu";

/** A draft of settings an agent shows; only its own card saves it. */
export interface AyarTaslagi {
  tur: "ayarTaslagi";
  taslakKimligi: string;
  parmakIzi: string;
  satirlar: readonly DraftRow[];
  /** `null` until the user does something with it. */
  sonuc: DraftOutcome | null;
  /** The session has a newer draft, so nothing more can be done with this one. */
  eskidi: boolean;
  /** It came while another one was open, which the user may have been about to save. */
  yerineGecti: boolean;
}

/**
 * Where a draft stands; `eskidi` is one that a newer draft replaced before it
 * was answered.
 */
export type TaslakHali = "acik" | "eskidi" | DraftOutcome["kind"];

export function taslakHali({ sonuc, eskidi }: AyarTaslagi): TaslakHali {
  return sonuc?.kind ?? (eskidi ? "eskidi" : "acik");
}

/** The draft an event brings, after the one the session showed last. */
export function gelenTaslak(
  olay: Extract<Event, { type: "settings_drafted" }>,
  onceki: AyarTaslagi | null,
): AyarTaslagi {
  return {
    tur: "ayarTaslagi",
    taslakKimligi: olay.draft_id,
    parmakIzi: olay.fingerprint,
    satirlar: olay.rows,
    sonuc: null,
    eskidi: false,
    yerineGecti: onceki !== null && taslakHali(onceki) === "acik",
  };
}

/** What saving the draft would set. */
export function degisiklikler(satirlar: readonly DraftRow[]): LookChoice[] {
  return satirlar.flatMap((satir) => (satir.kind === "change" ? [satir.to] : []));
}

/** The page where the user changes each of these themselves; `null` while there is none. */
const ALAN_SAYFASI: Record<LockedArea, CanliSayfa | null> = {
  permission_cards: "guvenlik",
  policy_file: "guvenlik",
  hooks: "tetikleyiciler",
  mcp_servers: "mcp",
  routines: null,
  vault: "vault",
  accounts: "hesaplar",
  sounds: "ada",
  language: "genel",
};

/** The pages the locked rows lead to, each once; empty when nothing is locked. */
export function kilitliSayfalar(satirlar: readonly DraftRow[]): CanliSayfa[] {
  const kilitliler = satirlar.filter((satir) => satir.kind === "locked");
  const sayfalar = kilitliler.flatMap(({ area }) => (area && ALAN_SAYFASI[area]) ?? []);
  // Where no page is known the settings still open, on their first one.
  return kilitliler.length > 0 && sayfalar.length === 0 ? ["genel"] : [...new Set(sayfalar)];
}

export interface TaslakIslevleri {
  /** The look as it is now; the card never goes by what the agent says it is. */
  simdi: SimdikiGorunum;
  /** Absent where the session cannot be answered from, such as a read-only one. */
  yanitla?: (taslak: AyarTaslagi, yanit: DraftAnswer) => Promise<void>;
  sayfaAc: (sayfa: CanliSayfa) => void;
}

/** `null` where nothing keeps the look; a draft is then only shown. */
export const AyarTaslagiBaglami = createContext<TaslakIslevleri | null>(null);
