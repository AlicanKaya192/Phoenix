import type { AjanBlogu, Izin, Oge, Parca, Soru } from "../durum/sohbet";
import type { Plan } from "../plan/planDurumu";
import type { Event } from "../protokol/uretilen/Event";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { oturumDurumu } from "../yanYana/OturumAkisi";

export type Bekleyen = Izin | Soru | Plan;

export interface BekleyenKart {
  sohbet: SessionSummary;
  kart: Bekleyen;
}

export function sohbetHali({ agent }: SessionSummary, olaylar: readonly Event[]) {
  return oturumDurumu(olaylar, agent ?? "claude");
}

function bekliyorMu(parca: Parca): parca is Bekleyen {
  switch (parca.tur) {
    case "izin":
      return parca.karar === null;
    case "soru":
      return parca.kaynak === null;
    case "plan":
      return parca.onay === null;
    default:
      return false;
  }
}

/** Every card that waits for the user, in the chats that run. */
export function bekleyenKartlar(
  sohbetler: readonly SessionSummary[],
  kayitlar: ReadonlyMap<string, readonly Event[]>,
): BekleyenKart[] {
  return sohbetler
    .filter(({ running }) => running)
    .flatMap((sohbet) => {
      const olaylar = kayitlar.get(sohbet.session_id);
      const ogeler = olaylar ? sohbetHali(sohbet, olaylar).ogeler : [];
      return ogeler
        .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar.filter(bekliyorMu) : []))
        .map((kart) => ({ sohbet, kart }));
    });
}

/** The card as a phone may answer it: a yes is for this one time. */
function birKezlik<P extends Parca>(parca: P): P {
  return parca.tur === "izin" && parca.karar === null
    ? { ...parca, oturumKapsami: null, projeKapsami: null }
    : parca;
}

export function telefonIcin(ogeler: readonly Oge[]): Oge[] {
  return ogeler.map((oge) =>
    oge.tur === "ajan" ? { ...oge, parcalar: oge.parcalar.map(birKezlik) } : oge,
  );
}

/** A card alone, as its chat would draw it. */
export function yalnizKart({ sohbet, kart }: BekleyenKart): AjanBlogu {
  return {
    tur: "ajan",
    kimlik: 0,
    ajan: sohbet.agent ?? "claude",
    alt: null,
    parcalar: [birKezlik(kart)],
  };
}

type Cevap = Extract<PhoneCall, { request_id: string }>;

/** What a call names of the card it answers. */
export function kartKimligi(
  session_id: string,
  kart: Pick<Bekleyen, "istekKimligi" | "parmakIzi">,
): Pick<Cevap, "session_id" | "request_id" | "fingerprint"> {
  return { session_id, request_id: kart.istekKimligi, fingerprint: kart.parmakIzi };
}
