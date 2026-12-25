export const tr = {
  ac: "İş kolunu aç",
  kapat: "İş kolunu kapat",
  durdur: "İş kolunu durdur",
  gorev: "Ana sohbetin verdiği iş",
  cevapGeldi: (b: string) => `“${b}” iş kolundan cevap geldi`,
  surenler: (n: number) => `${n} iş kolu sürüyor`,
  hepsi: "Bu sohbetin iş kolları",
  panel: (b: string) => `İş kolu: ${b}`,
  yaz: "Bu iş koluna yaz",
  gonder: "Gönder",
  gitmedi: "Mesaj iş koluna ulaşmadı. Yeniden dene.",
  arac: { basladi: "İş kolu başlattı", bakti: "İş kollarına baktı" },
  haller: {
    calisiyor: "Çalışıyor",
    onay: "Onay bekliyor",
    sira: "Sıra bekliyor",
    askida: "Askıda",
    bitti: "Bitti",
    hata: "Hata verdi",
    durduruldu: "Durduruldu",
  },
};

export type KolMetinleri = typeof tr;
