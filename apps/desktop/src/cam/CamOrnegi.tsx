import type { ReactNode } from "react";
import type { CamKabugu } from "../uygulama/kabuk";
import { CamSaglayici } from "./CamSaglayici";
import { type CamAyari, VARSAYILAN_CAM } from "./camAyari";

// The design's sample glass, for the design-data mode only: nothing is saved.

const SAKIN: CamAyari = { ...VARSAYILAN_CAM, acik: true };
/** The cover chosen over the calm picture is too thin for this one. */
const ZORLU: CamAyari = { ...SAKIN, manzara: "ogle-yaylasi", ortu: 59 };

const ORNEKLER = {
  kapali: VARSAYILAN_CAM,
  sakin: SAKIN,
  zorlu: ZORLU,
  eksik: { ...ZORLU, dosyadan: true },
} satisfies Record<string, CamAyari>;
export type CamOrnekAdi = keyof typeof ORNEKLER;

const ORNEK_KABUK: CamKabugu = {
  arkaPlanSec: async () => ({ status: "cancelled" }),
  arkaPlanOku: async () => ({ status: "unusable", name: "manzara.jpg", problem: "missing" }),
};

export function CamOrnegi({ ornek, children }: { ornek: CamOrnekAdi; children: ReactNode }) {
  return (
    <CamSaglayici kabuk={ORNEK_KABUK} ilkAyar={ORNEKLER[ornek]}>
      {children}
    </CamSaglayici>
  );
}
