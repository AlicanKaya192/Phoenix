import { useEffect, useEffectEvent, useMemo, useSyncExternalStore } from "react";
import { useMobilMetinleri } from "./metinler";

/** What `Away.kt` gives the page: what the app does while nobody looks at it. */
interface TelefonUzakta {
  /** `Durum` as text. */
  state: () => string;
  setNotices: (on: boolean) => void;
  setHands: (on: boolean) => void;
  openHandsSettings: () => void;
  /** The chat whose notice the user came by, once; else empty. */
  takeChat: () => string;
  /** The words of the notices, as text. */
  words: (words: string) => void;
}

declare global {
  interface Window {
    PhoenixAway?: TelefonUzakta;
  }
}

interface Durum {
  notices: boolean;
  /** Android lets the app show them. */
  mayNotify: boolean;
  /** The agents can work on the phone with this build of the app. */
  hasHands: boolean;
  hands: boolean;
  /** Android runs the service the agents need. */
  handsRun: boolean;
}

export interface Uzakta extends Durum {
  bildirimleriAyarla: (acik: boolean) => void;
  elleriAyarla: (acik: boolean) => void;
  elAyarlariniAc: () => void;
}

/** The shell says it whenever the app is in front again. */
const GORUNDU = "phoenix-network";
const DEGISTI = "phoenix-away";

function izle(degisti: () => void): () => void {
  window.addEventListener(GORUNDU, degisti);
  window.addEventListener(DEGISTI, degisti);
  return () => {
    window.removeEventListener(GORUNDU, degisti);
    window.removeEventListener(DEGISTI, degisti);
  };
}

/** `null` where the shell offers nothing of it. */
export function useUzakta(): Uzakta | null {
  const metin = useSyncExternalStore(izle, () => window.PhoenixAway?.state() ?? null);
  return useMemo(() => {
    const telefon = window.PhoenixAway;
    if (metin === null || !telefon) {
      return null;
    }
    const yap = (is: () => void) => {
      is();
      window.dispatchEvent(new Event(DEGISTI));
    };
    return {
      ...(JSON.parse(metin) as Durum),
      bildirimleriAyarla: (acik) => yap(() => telefon.setNotices(acik)),
      elleriAyarla: (acik) => yap(() => telefon.setHands(acik)),
      elAyarlariniAc: () => telefon.openHandsSettings(),
    };
  }, [metin]);
}

/** Takes the user to the chat whose notice they came by. */
export function useBildirimdenGelis(sohbetAc: (kimlik: string) => void): void {
  const ac = useEffectEvent(sohbetAc);
  useEffect(() => {
    const bak = () => {
      const kimlik = window.PhoenixAway?.takeChat();
      if (kimlik) {
        ac(kimlik);
      }
    };
    bak();
    window.addEventListener(GORUNDU, bak);
    return () => window.removeEventListener(GORUNDU, bak);
  }, []);
}

/** Has the notices speak the language the page shows. */
export function useBildirimSozleri(): void {
  const { bildirimSozleri } = useMobilMetinleri();
  useEffect(() => {
    window.PhoenixAway?.words(JSON.stringify(bildirimSozleri));
  }, [bildirimSozleri]);
}
