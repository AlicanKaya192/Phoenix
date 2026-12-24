import { OrnekSohbet } from "../ayarTaslagi/TaslakTasarimi";
import type { Oge } from "../durum/sohbet";
import { type BeceriOnerisi, BeceriOnerisiBaglami } from "./oneriDurumu";

/** The design's sample suggestion (v4f.py `kopru_gozlemci_beceri`). */
export const ORNEK_ONERI: BeceriOnerisi = {
  tur: "beceriOnerisi",
  oneriKimligi: "oneri-1",
  parmakIzi: "ornek",
  ad: "test-gecmeden-birlestirme-yok",
  aciklama: "Bir dalı ana dala birleştirmeden önce.",
  metin:
    "1. İlgili testleri çalıştır.\n2. Sonucu farkın yanına yaz.\n3. Test kaldıysa birleştirme.",
  sonuc: null,
};

const SOHBET: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Geri tuşu derse dönerken konumu kaybediyor, düzelt." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "gemini",
    alt: "Gemini · beceri önerdi",
    parcalar: [
      { tur: "metin", metin: "Düzelttim, testler geçti. Bu işten bir beceri çıkardım." },
      ORNEK_ONERI,
    ],
  },
];

export function OneriTasarimi() {
  return (
    <BeceriOnerisiBaglami value={async () => null}>
      <OrnekSohbet ogeler={SOHBET} />
    </BeceriOnerisiBaglami>
  );
}
