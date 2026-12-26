/** The texts of the terminal; Turkish is the source language. */
export const tr = {
  terminal: "Terminal",
  yeni: "Yeni terminal",
  sekmeyiKapat: (ad: string) => `${ad} terminalini kapat`,
  kapat: "Terminali kapat",
  yukseklik: "Terminalin yüksekliği",
  gormez: "Ajan bu terminali göremez ve yazamaz",
  uzaktanAcilmaz:
    "Yalnızca bu pencereden kullanılır; telefondan ve uzaktan açılmaz. Phoenix'in anahtarları terminale verilmez.",
  aciliyor: "Terminal açılıyor…",
  acilamadi: "Terminal açılamadı.",
  secili: (satir: number) => `Seçili ${satir} satır`,
  maskelenir: "Gizli görünen değerler maskelenerek eklenir.",
  sohbetYok: "Eklemek için yazılabilen bir sohbet aç.",
  cokUzun: "Seçim çok uzun. Daha azını seç.",
  dolu: "Mesajında yer kalmadı. Önce bir alıntıyı kaldır.",
  vazgec: "Vazgeç",
  mesajaEkle: "Mesaja ekle",
  eklendi: (gizlenen: number) =>
    gizlenen === 0
      ? "Mesajına eklendi."
      : `Mesajına eklendi. Gizli görünen ${gizlenen} değer maskelendi.`,
  eklenemedi: "Mesaja eklenemedi.",
  kapatilsinMi: "Terminal kapatılsın mı?",
  calisiyor: "İçinde bir program hâlâ çalışıyor:",
  durdur: "Programı durdur ve kapat",
  gizle: "Paneli gizle, program sürsün",
  uygula: "Seçileni uygula",
};

export type TerminalMetinleri = typeof tr;
