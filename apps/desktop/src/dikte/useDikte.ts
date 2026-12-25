import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Dil } from "../dil/dil";
import type { DikteHaberi, SagirlikNedeni, SesliKabuk } from "../sesli/kabuk";
import { soyleneniEkle } from "./soyleneniEkle";

/** `bitiyor`: the microphone is let go, and the last words are on their way. */
export type DikteHali = "kapali" | "aciliyor" | "dinliyor" | "bitiyor";
export type DikteSorunu = SagirlikNedeni | "no_files" | "baslamadi";

/** The draft that is written to. */
export interface DikteYeri {
  /** Whose draft the composer shows. */
  taslak: string;
  /** Changes a draft the composer does not show any more, for the words that come late. */
  sonradan: (taslak: string, degistir: (metin: string) => string) => void;
}

interface DikteGirdisi {
  /** Absent where nothing can be dictated. */
  kabuk: Pick<SesliKabuk, "dikteBaslat" | "dikteBitir"> | undefined;
  yer: DikteYeri | undefined;
  dil: Dil;
  metin: string;
  onMetin: (metin: string) => void;
  onGonder: (() => void) | undefined;
  kutu: RefObject<HTMLTextAreaElement | null>;
}

export interface Dikte {
  hal: DikteHali;
  sorun: DikteSorunu | null;
  /** Something was written since the composer is there: the models are ready. */
  yazdi: boolean;
  basla: (dil: Dil) => void;
  bitir: () => void;
  /** Sends the message once its last words are there. */
  bitirVeGonder: () => void;
  sorunuYaz: (sorun: DikteSorunu | null) => void;
  /** Around a word that is being composed, which another text would break. */
  birlesiyor: (suruyor: boolean) => void;
}

const bildir = (hata: unknown) => {
  console.error("phoenix: dictation failed", hata);
};

/** Writes what the user says into the draft, sentence by sentence, for as long as they want it. */
export function useDikte({ kabuk, yer, dil, metin, onMetin, onGonder, kutu }: DikteGirdisi): Dikte {
  const [hal, setHal] = useState<DikteHali>("kapali");
  const [sorun, setSorun] = useState<DikteSorunu | null>(null);
  const [yazdi, setYazdi] = useState(false);
  const simdiki = useRef<DikteHali>("kapali");
  const guncel = useRef({ yer, dil, metin, onMetin, onGonder });
  /** The draft the last words belong to, once the composer shows another. */
  const ayrilan = useRef<string | null>(null);
  const gonderilecek = useRef(false);
  /** Words that wait until the one that is being composed is there. */
  const bekleyenler = useRef<string[] | null>(null);
  /** The shell is told to end only what it was told to begin. */
  const baslama = useRef(Promise.resolve());

  const gec = (yeni: DikteHali) => {
    simdiki.current = yeni;
    setHal(yeni);
  };

  const yaz = (soz: string) => {
    const { yer, dil, onMetin } = guncel.current;
    const alan = kutu.current;
    if (ayrilan.current !== null || !alan) {
      yer?.sonradan(
        ayrilan.current ?? yer.taslak,
        (eski) => soyleneniEkle({ metin: eski, imlec: eski.length }, soz, dil).metin,
      );
      return;
    }
    if (bekleyenler.current) {
      bekleyenler.current.push(soz);
      return;
    }
    // Behind what is marked, for nobody asked to have that replaced.
    const yeni = soyleneniEkle({ metin: alan.value, imlec: alan.selectionEnd }, soz, dil);
    // The next words may come before the page is drawn, and go behind these.
    flushSync(() => onMetin(yeni.metin));
    alan.setSelectionRange(yeni.imlec, yeni.imlec);
    if (yeni.imlec === yeni.metin.length) {
      alan.scrollTop = alan.scrollHeight;
    }
  };

  const bekleyenleriYaz = () => {
    const sozler = bekleyenler.current ?? [];
    bekleyenler.current = null;
    sozler.forEach(yaz);
  };

  const kapandi = (neden: DikteSorunu | null) => {
    if (neden) {
      gonderilecek.current = false;
      setSorun(neden);
    }
    ayrilan.current = null;
    gec("kapali");
  };

  const bitir = () => {
    if (simdiki.current !== "aciliyor" && simdiki.current !== "dinliyor") {
      return;
    }
    gec("bitiyor");
    baslama.current
      .then(() => {
        // It may not have begun at all.
        if (simdiki.current === "bitiyor") {
          return kabuk?.dikteBitir();
        }
      })
      .catch((hata: unknown) => {
        bildir(hata);
        kapandi("gone");
      });
  };

  const duy = (haber: DikteHaberi) => {
    if (haber.told === "writes") {
      if (simdiki.current === "aciliyor") {
        gec("dinliyor");
      }
    } else if (haber.told === "written") {
      setYazdi(true);
      yaz(haber.text);
    } else if (haber.told === "wrote") {
      kapandi(null);
    } else if (haber.why === "gone") {
      kapandi("gone");
    } else {
      gonderilecek.current = false;
      setSorun(haber.why);
      bitir();
    }
  };

  const basla = (secilen: Dil) => {
    if (!kabuk || simdiki.current === "bitiyor") {
      return;
    }
    setSorun(null);
    gonderilecek.current = false;
    if (simdiki.current === "kapali") {
      gec("aciliyor");
    }
    baslama.current = kabuk
      .dikteBaslat(secilen, duy)
      .then((durum) => {
        if (durum !== "started") {
          kapandi(durum === "no_files" ? "no_files" : "unsupported");
        }
      })
      .catch((hata: unknown) => {
        bildir(hata);
        kapandi("baslamadi");
      });
  };

  /** The composer shows another draft, or is gone: what is still to come belongs to the old one. */
  const ayril = (taslak: string | undefined) => {
    gonderilecek.current = false;
    if (simdiki.current !== "kapali" && taslak !== undefined) {
      ayrilan.current ??= taslak;
      bekleyenleriYaz();
      bitir();
    }
  };

  const eylemler = useRef({ ayril, bitir });
  useLayoutEffect(() => {
    const once = guncel.current;
    guncel.current = { yer, dil, metin, onMetin, onGonder };
    eylemler.current = { ayril, bitir };
    if (once.yer?.taslak === yer?.taslak) {
      return;
    }
    const metinleGecti = metin !== "" && metin === once.metin;
    if (metinleGecti) {
      gonderilecek.current = false;
      bitir();
    } else {
      ayril(once.yer?.taslak);
    }
  });
  useEffect(() => () => eylemler.current.ayril(guncel.current.yer?.taslak), []);

  useEffect(() => {
    if (hal === "kapali" && gonderilecek.current) {
      gonderilecek.current = false;
      if (guncel.current.metin.trim() !== "") {
        guncel.current.onGonder?.();
      }
    }
  }, [hal]);

  const dinler = hal === "aciliyor" || hal === "dinliyor";
  useEffect(() => {
    if (!dinler) {
      return;
    }
    const tus = (olay: KeyboardEvent) => {
      if (olay.key === "Escape" && !olay.isComposing) {
        eylemler.current.bitir();
      }
    };
    document.addEventListener("keydown", tus);
    return () => document.removeEventListener("keydown", tus);
  }, [dinler]);

  return {
    hal,
    sorun,
    yazdi,
    basla,
    bitir,
    bitirVeGonder: () => {
      gonderilecek.current = true;
      bitir();
    },
    sorunuYaz: setSorun,
    birlesiyor: (suruyor) => {
      if (suruyor) {
        bekleyenler.current ??= [];
      } else {
        // The word itself is there only after this event.
        queueMicrotask(bekleyenleriYaz);
      }
    },
  };
}
