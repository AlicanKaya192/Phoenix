import { useContext, useEffect, useRef, useState } from "react";
import type { Event } from "../protokol/uretilen/Event";
import { SesBaglami } from "../sesler/SesSaglayici";
import { sesOlayi } from "../sesler/sesOlayi";
import type { BildirimKabugu } from "../uygulama/kabuk";
import { bekleyen } from "./bekleyen";
import { useBildirimMetinleri } from "./metinler";

/** What is answered or goes on by itself within this time is not told. */
export const BEKLEME_MS = 1_200;
/** An event older than this comes from the record, not from now. */
const YENI_MS = 10_000;

const KAYIT_ANAHTARI = "phoenix.bildirim";
const KAPALI = "kapali";

function kayitliMi(): boolean {
  try {
    return localStorage.getItem(KAYIT_ANAHTARI) !== KAPALI;
  } catch {
    // Storage can be turned off; the user is told as at first.
    return true;
  }
}

function kaydet(acik: boolean): void {
  try {
    if (acik) {
      localStorage.removeItem(KAYIT_ANAHTARI);
    } else {
      localStorage.setItem(KAYIT_ANAHTARI, KAPALI);
    }
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

export interface BildirimAyari {
  acik: boolean;
  onDegistir: (acik: boolean) => void;
}

interface Sohbetler {
  baslik: (kimlik: string) => string;
  /** A thread of another chat; what it does shows there, and only its questions are told. */
  kolMu: (kimlik: string) => boolean;
  ac: (kimlik: string) => void;
}

/**
 * Tells the user outside the window when an agent waits for them or is done. The shell keeps
 * it back while the window is in front of them. `null` where no notification can be shown.
 */
export function useBildirimler(
  kabuk: BildirimKabugu | undefined,
  olaylar: ReadonlyMap<string, readonly Event[]>,
  sohbetler: Sohbetler,
): BildirimAyari | null {
  const m = useBildirimMetinleri();
  const sesliMi = useContext(SesBaglami)?.ayar.acik ?? false;
  const [acik, setAcik] = useState(kayitliMi);
  const guncel = useRef({ olaylar, sohbetler, m, sesliMi, acik });
  guncel.current = { olaylar, sohbetler, m, sesliMi, acik };
  const gorulen = useRef(new Map<string, number>());
  const zamanlar = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    if (!kabuk) {
      return;
    }
    const bildir = (kimlik: string) => {
      zamanlar.current.delete(kimlik);
      const { olaylar: simdiki, sohbetler: hepsi, m: metin, sesliMi: sesli } = guncel.current;
      const tur = bekleyen(simdiki.get(kimlik) ?? []);
      if (!guncel.current.acik || tur === null || (tur !== "onay" && hepsi.kolMu(kimlik))) {
        return;
      }
      kabuk
        .goster({
          title: hepsi.baslik(kimlik),
          text: metin.turler[tur],
          session_id: kimlik,
          silent: sesli,
        })
        .catch((hata: unknown) => {
          console.error("phoenix: the notification could not be shown", hata);
        });
    };
    for (const [kimlik, sohbetin] of olaylar) {
      const once = gorulen.current.get(kimlik) ?? 0;
      const son = sohbetin.at(-1)?.seq ?? 0;
      gorulen.current.set(kimlik, Math.max(once, son));
      const haberVar = sohbetin.some(
        (olay) =>
          olay.seq > once &&
          Math.abs(Date.now() - olay.at_ms) < YENI_MS &&
          sesOlayi(olay) !== null &&
          sesOlayi(olay) !== "mesaj",
      );
      if (haberVar && !zamanlar.current.has(kimlik)) {
        zamanlar.current.set(
          kimlik,
          setTimeout(() => bildir(kimlik), BEKLEME_MS),
        );
      }
    }
  }, [kabuk, olaylar]);

  useEffect(() => {
    kabuk
      ?.tiklaninca((kimlik) => guncel.current.sohbetler.ac(kimlik))
      .catch((hata: unknown) => {
        console.error("phoenix: clicks on the notifications are not heard", hata);
      });
    const bekleyenler = zamanlar.current;
    return () => {
      for (const zaman of bekleyenler.values()) {
        clearTimeout(zaman);
      }
      bekleyenler.clear();
    };
  }, [kabuk]);

  if (!kabuk) {
    return null;
  }
  return {
    acik,
    onDegistir: (yeni) => {
      setAcik(yeni);
      kaydet(yeni);
    },
  };
}
