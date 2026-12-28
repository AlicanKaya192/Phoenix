/** The panel of what the agent writes and runs right now. */
export const tr = {
  ad: "Canlı kod ve sonuç",
  kod: "Kod",
  sonuc: "Sonuç",
  gizle: "Gizle",
  onceki: "Önceki",
  sonraki: "Sonraki",
  kodYok: "Ajan bir dosya yazınca kod burada görünür.",
  sonucYok:
    "Ajan bir komut çalıştırınca sonucu burada görünür. Model eğitimindeki değerler çizgiyle gösterilir.",
  calisiyor: "Çalışıyor…",
  ciktiYok: "Çıktı vermeden bitti.",
  olcum: (ad: string, sayi: number) => `${ad}, ${sayi} değer`,
};
export type CanliMetinleri = typeof tr;
