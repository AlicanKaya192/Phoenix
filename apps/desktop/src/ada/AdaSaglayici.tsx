import { createContext, type ReactNode, useEffect, useState } from "react";
import type { AdaKabugu } from "../uygulama/kabuk";
import type { AdaAyari } from "./adaAyari";

export interface AdaSecimi {
  ayar: AdaAyari;
  onDegistir: (degisen: Partial<AdaAyari>) => void;
}

/** `null` where there is no island; its settings are then not shown either. */
export const AdaBaglami = createContext<AdaSecimi | null>(null);

interface AdaSaglayiciProps {
  kabuk: Pick<AdaKabugu, "adaAyarla">;
  ilkAyar: AdaAyari;
  /** Keeps a changed choice, where the island's own page reads it too. */
  kaydet: (ayar: AdaAyari) => void;
  children: ReactNode;
}

/** Has the shell open, change or close the island as the user wants it. */
export function AdaSaglayici({ kabuk, ilkAyar, kaydet, children }: AdaSaglayiciProps) {
  const [ayar, setAyar] = useState(ilkAyar);
  const { goster, ekran, paylasimdaGizle, tamEkrandaGizle } = ayar;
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
  const degistir = (degisen: Partial<AdaAyari>) => {
    const yeni = { ...ayar, ...degisen };
    setAyar(yeni);
    kaydet(yeni);
  };
  return <AdaBaglami value={{ ayar, onDegistir: degistir }}>{children}</AdaBaglami>;
}
