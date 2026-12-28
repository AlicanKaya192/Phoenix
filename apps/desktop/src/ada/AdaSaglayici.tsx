import { createContext, type ReactNode, useEffect, useState } from "react";
import type { EkKabugu } from "../adaEk/kabuk";
import type { AdaKabugu, SorTusuDurumu } from "../uygulama/kabuk";
import type { AdaAyari } from "./adaAyari";

export interface AdaSecimi {
  ayar: AdaAyari;
  onDegistir: (degisen: Partial<AdaAyari>) => void;
  /** What became of the keys to ask with. */
  sorDurumu: SorTusuDurumu;
  /** What else the island can show; absent where it cannot. */
  ekler?: EkKabugu;
}

/** `null` where there is no island; its settings are then not shown either. */
export const AdaBaglami = createContext<AdaSecimi | null>(null);

interface AdaSaglayiciProps {
  kabuk: Pick<AdaKabugu, "adaAyarla" | "adaSorTusu" | "ekler">;
  ilkAyar: AdaAyari;
  /** Keeps a changed choice, where the island's own page reads it too. */
  kaydet: (ayar: AdaAyari) => void;
  children: ReactNode;
}

/** Has the shell open, change or close the island as the user wants it. */
export function AdaSaglayici({ kabuk, ilkAyar, kaydet, children }: AdaSaglayiciProps) {
  const [ayar, setAyar] = useState(ilkAyar);
  const { goster, ekran, paylasimdaGizle, tamEkrandaGizle, sor } = ayar;
  useEffect(() => {
    const secenekler = {
      screen: ekran === "ana" ? "primary" : "pointer",
      hide_from_capture: paylasimdaGizle,
      hide_in_full_screen: tamEkrandaGizle,
    } as const;
    kabuk.adaAyarla(goster ? secenekler : null).catch((hata: unknown) => {
      console.error("phoenix: the island could not be changed", hata);
    });
  }, [kabuk, goster, ekran, paylasimdaGizle, tamEkrandaGizle]);
  const [sorDurumu, setSorDurumu] = useState<SorTusuDurumu>("off");
  // Without the island there is nothing to ask on.
  const tus = goster && sor !== "kapali" ? sor : null;
  useEffect(() => {
    let gecerli = true;
    kabuk
      .adaSorTusu(tus)
      .then((durum) => gecerli && setSorDurumu(durum))
      .catch((hata: unknown) => {
        console.error("phoenix: the keys to ask with could not be changed", hata);
      });
    return () => {
      gecerli = false;
    };
  }, [kabuk, tus]);
  const degistir = (degisen: Partial<AdaAyari>) => {
    const yeni = { ...ayar, ...degisen };
    setAyar(yeni);
    kaydet(yeni);
  };
  return (
    <AdaBaglami value={{ ayar, onDegistir: degistir, sorDurumu, ekler: kabuk.ekler }}>
      {children}
    </AdaBaglami>
  );
}
