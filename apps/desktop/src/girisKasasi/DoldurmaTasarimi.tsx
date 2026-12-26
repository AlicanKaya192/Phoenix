import { TARAYICI_ARACI } from "../ajanTarayicisi/adim";
import { OrnekSohbet } from "../ayarTaslagi/TaslakTasarimi";
import type { Oge } from "../durum/sohbet";
import { ORNEK_DOLDURMA } from "./ornekKasa";

const SOHBET: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Giriş yapıp panelin açıldığını kontrol eder misin?" },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: "Codex · izin bekliyor",
    parcalar: [
      { tur: "metin", metin: "Giriş sayfası açık, kayıtlı girişi kullanıyorum." },
      {
        tur: "izin",
        istekKimligi: "doldurma",
        parmakIzi: "",
        arac: TARAYICI_ARACI,
        girdi: ORNEK_DOLDURMA,
        risk: "normal",
        oturumKapsami: null,
        projeKapsami: null,
        karar: null,
        kaynak: null,
        telefonaGitti: false,
      },
    ],
  },
];

/** The card before a form is filled in (v5f.py `kasa_onay`). */
export function DoldurmaTasarimi() {
  return <OrnekSohbet ogeler={SOHBET} />;
}
