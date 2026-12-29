import type { ReactNode } from "react";
import { GuncellemeBaglami } from "./baglam";
import { AjanSorusu, Iniyor, Kuruluyor } from "./GuncellemeEkrani";
import { ORNEK_SURUM, ornekGuncelleme } from "./ornekGuncelleme";
import type { GuncellemeHali } from "./useGuncelleme";

const hicbirSey = () => {};
const INEN = { bytes: 38_000_000, of: 61_000_000 };
const GECEN_MS = 9_000;

const HALLER = {
  "guncelleme-serit": { tur: "hazir" },
  "guncelleme-bekliyor": { tur: "bekliyor" },
  "guncelleme-olmadi": { tur: "olmadi", neden: "not_ours" },
  "guncelleme-iniyor": { tur: "iniyor", paket: INEN, baslangicMs: 0, arkada: false },
  "guncelleme-ajanlar": { tur: "soruluyor" },
  "guncelleme-kuruluyor": { tur: "kuruluyor" },
} as const satisfies Record<string, GuncellemeHali>;
export type GuncellemeEkranAdi = keyof typeof HALLER;

interface GuncellemeTasarimiProps {
  ekran: GuncellemeEkranAdi;
  /** The chat it stands over. */
  children: ReactNode;
}

/** The frames of an update (v4a.py `update`) in the design-data mode. */
export function GuncellemeTasarimi({ ekran, children }: GuncellemeTasarimiProps) {
  const ustte = {
    "guncelleme-iniyor": (
      <Iniyor
        surum={ORNEK_SURUM}
        paket={INEN}
        gecenMs={GECEN_MS}
        onVazgec={hicbirSey}
        onArkada={hicbirSey}
      />
    ),
    "guncelleme-ajanlar": (
      <AjanSorusu calisan={2} onBekle={hicbirSey} onKur={hicbirSey} onVazgec={hicbirSey} />
    ),
    "guncelleme-kuruluyor": <Kuruluyor surum={ORNEK_SURUM} />,
  };
  return (
    <GuncellemeBaglami value={ornekGuncelleme(HALLER[ekran])}>
      {children}
      {ekran in ustte && ustte[ekran as keyof typeof ustte]}
    </GuncellemeBaglami>
  );
}
