import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { type HafizaEylemleri, HafizaSayfasi } from "./HafizaSayfasi";
import * as ornek from "./ornekHafiza";

const ETKISIZ = () => {};

const EYLEMLER: HafizaEylemleri = {
  ayarla: ETKISIZ,
  projeSec: ETKISIZ,
  cevapla: ETKISIZ,
  sil: ETKISIZ,
  geriGetir: ETKISIZ,
  birlesmeyiGeriAl: ETKISIZ,
  denetle: ETKISIZ,
  mesajaGit: ETKISIZ,
};

/** The design's frames: each half of the page, and the warning over the second. */
export const HAFIZA_EKRANLARI = ["hafiza", "hafiza-denetim", "hafiza-uyari"] as const;
export type HafizaEkrani = (typeof HAFIZA_EKRANLARI)[number];

export function HafizaTasarimi({ ekran }: { ekran: HafizaEkrani }) {
  return (
    <HafizaSayfasi
      cekirdek={ORNEK_CEKIRDEK}
      liste={ornek.LISTE}
      eylemler={EYLEMLER}
      simdi={ornek.SIMDI}
      yalniz={ekran === "hafiza" ? "kayitlar" : "denetim"}
      ilkAcikKayit={ornek.KONUM.id}
      ilkUyari={ekran === "hafiza-uyari"}
    />
  );
}
