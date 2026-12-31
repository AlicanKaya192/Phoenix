import { DILLER, type Dil } from "../dil/dil";
import { type Kisayol, kisayolEngeli } from "../komutlar/tus";

/** The languages Phoenix is spoken to in: those of its windows. */
export const SESLI_DILLER = DILLER;
export type SesliDil = Dil;
/** Those in which it knows the weather and the reminders by itself. */
export type AnaDil = "tr" | "en";
export const anaDil = (dil: SesliDil): AnaDil => (dil === "tr" ? "tr" : "en");

/** There were three to choose from once. */
const ESKI_TUSLAR: Readonly<Record<string, Kisayol>> = {
  ctrl_shift: { ctrl: true, alt: false, shift: true, tus: "F9" },
  alt: { ctrl: false, alt: true, shift: false, tus: "F9" },
  ctrl_alt: { ctrl: true, alt: true, shift: false, tus: "F9" },
};

/** How Phoenix answers what was said to it: aloud, or in writing over the screen. */
export const CEVAP_YOLLARI = ["sesli", "yazi"] as const;
export type CevapYolu = (typeof CEVAP_YOLLARI)[number];

/** The voices by the names of their files: a woman's and a man's. */
export const SESLER = ["F1", "M4"] as const;
export type SesAdi = (typeof SESLER)[number];

export interface SesliAyari {
  /** The microphone waits for Phoenix's name. Nobody is listened to who did not ask for it. */
  acik: boolean;
  dil: SesliDil;
  cevap: CevapYolu;
  ses: SesAdi;
  /** What was asked for aloud is done without a question where it can be made good again. */
  sormadan: boolean;
  /** Phoenix hears nothing for now: the microphone itself is off, and everything else stays. */
  mikrofonKapali: boolean;
  /** What switches the microphone off and on, in whatever program one is. */
  mikrofonTusu: Kisayol | null;
}

export const SESLI_KAYDI = "phoenix.sesli";

type Ham = Partial<Record<keyof SesliAyari, unknown>> | null;

/** The saved choice; what is missing or makes no sense is the default. */
export function kayitliSesli(
  arayuzDili: string,
  depo: Pick<Storage, "getItem"> = localStorage,
): SesliAyari {
  let ham: Ham = null;
  try {
    ham = JSON.parse(depo.getItem(SESLI_KAYDI) ?? "null");
  } catch {
    // Storage can be turned off or hold something else.
  }
  return {
    acik: ham?.acik === true,
    dil: SESLI_DILLER.find((ad) => ad === ham?.dil) ?? (arayuzDili === "tr" ? "tr" : "en"),
    cevap: CEVAP_YOLLARI.find((ad) => ad === ham?.cevap) ?? "sesli",
    ses: kayitliSes(ham?.ses),
    sormadan: ham?.sormadan !== false,
    mikrofonKapali: ham?.mikrofonKapali === true,
    mikrofonTusu: kayitliTus(ham?.mikrofonTusu),
  };
}

function kayitliTus(ham: unknown): Kisayol | null {
  if (typeof ham === "string") {
    return ESKI_TUSLAR[ham] ?? null;
  }
  const { ctrl, alt, shift, tus } = (ham ?? {}) as Partial<Record<keyof Kisayol, unknown>>;
  if (typeof tus !== "string") {
    return null;
  }
  const kisayol = { ctrl: ctrl === true, alt: alt === true, shift: shift === true, tus };
  return kisayolEngeli(kisayol) === null ? kisayol : null;
}

/** There were five of each once: who chose one of the men still hears a man. */
function kayitliSes(ham: unknown): SesAdi {
  return typeof ham === "string" && /^M[1-5]$/.test(ham) ? "M4" : "F1";
}

/** Keeps the choice; the island's own window reads it from there too. */
export function sesliyiKaydet(
  ayar: SesliAyari,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(SESLI_KAYDI, JSON.stringify(ayar));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}
