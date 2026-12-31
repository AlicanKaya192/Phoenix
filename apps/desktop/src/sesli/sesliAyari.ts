import { DILLER, type Dil } from "../dil/dil";

/** The languages Phoenix is spoken to in: those of its windows. */
export const SESLI_DILLER = DILLER;
export type SesliDil = Dil;
/** Those in which it knows the weather and the reminders by itself. */
export type AnaDil = "tr" | "en";
export const anaDil = (dil: SesliDil): AnaDil => (dil === "tr" ? "tr" : "en");

/** What is pressed with F9 to switch the microphone off and on, in whatever program one is. */
export const MIKROFON_TUSLARI = ["kapali", "ctrl_shift", "alt", "ctrl_alt"] as const;
export type MikrofonTusu = (typeof MIKROFON_TUSLARI)[number];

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
  mikrofonTusu: MikrofonTusu;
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
    mikrofonTusu: MIKROFON_TUSLARI.find((ad) => ad === ham?.mikrofonTusu) ?? "kapali",
  };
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
