import { createContext, useContext } from "react";
import { Secim } from "../ayarlar/parcalar";
import { type Ceviriler, useMetinler } from "../dil/dil";

/**
 * Whether the user pays for what the agents use. With a membership they do not, so an
 * amount of money would only make them ask what it is for: they see none.
 */
export const OdemeBaglami = createContext(false);

export function useOdemeli(): boolean {
  return useContext(OdemeBaglami);
}

/** The small, the medium and the large limit a member picks from, in one unit. */
export type Seviyeler = readonly [number, number, number];

const ADLAR: Ceviriler<readonly [string, string, string]> = {
  tr: ["Küçük", "Orta", "Büyük"],
  en: ["Small", "Medium", "Large"],
  zh: ["小", "中", "大"],
  ko: ["작게", "보통", "크게"],
  ja: ["小", "中", "大"],
  de: ["Klein", "Mittel", "Groß"],
  "pt-BR": ["Pequeno", "Médio", "Grande"],
  id: ["Kecil", "Sedang", "Besar"],
  ru: ["Малый", "Средний", "Большой"],
  fr: ["Petite", "Moyenne", "Grande"],
};

/** The name of the smallest level that holds `deger`. */
export function useSeviyeAdi(): (deger: number, seviyeler: Seviyeler) => string {
  const adlar = useMetinler(ADLAR);
  return (deger, seviyeler) => {
    const sira = seviyeler.findIndex((seviye) => deger <= seviye);
    return adlar[sira === -1 ? 2 : (sira as 0 | 1 | 2)];
  };
}

interface SeviyeSecimiProps {
  etiket: string;
  seviyeler: Seviyeler;
  secili: number | null;
  onSec: (deger: number) => void;
}

/** How a member says how much work may be done at most. */
export function SeviyeSecimi({ etiket, seviyeler, secili, onSec }: SeviyeSecimiProps) {
  const adi = useSeviyeAdi();
  return (
    <Secim
      etiket={etiket}
      secenekler={seviyeler.map((seviye) => ({
        deger: String(seviye),
        ad: adi(seviye, seviyeler),
      }))}
      secili={String(secili)}
      onSec={(deger) => onSec(Number(deger))}
    />
  );
}
