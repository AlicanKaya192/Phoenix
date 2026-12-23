import type { AjanTuru } from "../../ortak/ajanlar";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardLane } from "../../protokol/uretilen/BoardLane";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import type { AjanHali, OdaAjani } from "../odaDurumu";

/** The lanes from left to right. */
export const SERITLER: readonly BoardLane[] = ["todo", "running", "review", "done"];

/** `durmus`: the session is on record and no agent runs in it. */
export type KartHali = AjanHali | "durmus";

/** Who works on a card, and what its session really does now. */
export interface KartOturumu {
  kimlik: string;
  ajan: AjanTuru;
  /** The name of the user's agent; `null` for a plain one. */
  ad: string | null;
  hal: KartHali;
}

/** `null` for a card without a session, and for a session the list does not have yet. */
export function kartOturumu(
  kart: BoardCard,
  calisanlar: readonly OdaAjani[],
  oturumlar: readonly SessionSummary[],
): KartOturumu | null {
  const kimlik = kart.session_id;
  if (kimlik === null) {
    return null;
  }
  const calisan = calisanlar.find((ajan) => ajan.kimlik === kimlik);
  if (calisan) {
    return { kimlik, ajan: calisan.ajan, ad: calisan.ad ?? kart.worker, hal: calisan.durum };
  }
  const ozet = oturumlar.find((oturum) => oturum.session_id === kimlik);
  return ozet ? { kimlik, ajan: ozet.agent ?? "claude", ad: kart.worker, hal: "durmus" } : null;
}

export function seritKartlari(kartlar: readonly BoardCard[], serit: BoardLane): BoardCard[] {
  return kartlar.filter((kart) => kart.lane === serit);
}

/** Where a card is put: before another one of the lane, or at its end. */
export interface KartYeri {
  serit: BoardLane;
  onunde: string | null;
}

export type Yon = "yukari" | "asagi" | "sol" | "sag";

/** The place one step away; `null` at an edge of the board. */
export function komsuYer(kartlar: readonly BoardCard[], kimlik: string, yon: Yon): KartYeri | null {
  const kart = kartlar.find((aday) => aday.id === kimlik);
  if (!kart) {
    return null;
  }
  const serit = seritKartlari(kartlar, kart.lane);
  const sira = serit.indexOf(kart);
  switch (yon) {
    case "yukari":
      return sira === 0 ? null : { serit: kart.lane, onunde: serit[sira - 1]?.id ?? null };
    case "asagi":
      return sira === serit.length - 1
        ? null
        : { serit: kart.lane, onunde: serit[sira + 2]?.id ?? null };
    default: {
      const hedef = SERITLER[SERITLER.indexOf(kart.lane) + (yon === "sag" ? 1 : -1)];
      return hedef
        ? { serit: hedef, onunde: seritKartlari(kartlar, hedef)[sira]?.id ?? null }
        : null;
    }
  }
}

/** The card the focus goes to from another one, seen the way the board is drawn. */
export function komsuKart(kartlar: readonly BoardCard[], kimlik: string, yon: Yon): string | null {
  const kart = kartlar.find((aday) => aday.id === kimlik);
  if (!kart) {
    return null;
  }
  const serit = seritKartlari(kartlar, kart.lane);
  const sira = serit.indexOf(kart);
  if (yon === "yukari" || yon === "asagi") {
    return serit[sira + (yon === "asagi" ? 1 : -1)]?.id ?? null;
  }
  // An empty lane has nothing to stand on, so the next one that has cards is meant.
  const adim = yon === "sag" ? 1 : -1;
  for (
    let hedef = SERITLER.indexOf(kart.lane) + adim;
    hedef >= 0 && hedef < SERITLER.length;
    hedef += adim
  ) {
    const kartlari = seritKartlari(kartlar, SERITLER[hedef] ?? "todo");
    const enYakin = kartlari[Math.min(sira, kartlari.length - 1)];
    if (enYakin) {
      return enYakin.id;
    }
  }
  return null;
}

/** Whether putting the card there leaves it where it is. */
export function yerindeMi(kartlar: readonly BoardCard[], kimlik: string, yer: KartYeri): boolean {
  const serit = seritKartlari(kartlar, yer.serit);
  const sira = serit.findIndex((kart) => kart.id === kimlik);
  if (sira < 0) {
    return false;
  }
  return yer.onunde === kimlik || (serit[sira + 1]?.id ?? null) === yer.onunde;
}
