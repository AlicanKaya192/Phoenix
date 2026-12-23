import type { OncekiMetinleri } from "./tr";

export const de: OncekiMetinleri = {
  sordu: "Hat frühere Sitzungen gefragt",
  saltOkur: "nur lesend",
  bulunamadi: "Keine andere Sitzung enthält diese Wörter.",
  veri: "Text aus einer früheren Sitzung · Daten",
  maskelendi: (n) => `maskierte Geheimnisse: ${n}`,
  maske: "maskiert",
  sen: "von dir geschrieben",
  arac: "hat frühere Sitzungen gefragt",
  ayar: "Agenten dürfen frühere Sitzungen fragen",
  ayarAciklama:
    "Ein Agent liest kurze Ausschnitte aus den anderen Sitzungen desselben Projekts. Ein Ausschnitt geht an den Anbieter des fragenden Agenten, auch wenn das Gespräch mit einem anderen Anbieter geführt wurde. Geheimnisse werden maskiert.",
  denetim: "frühere Sitzungen offen",
};
