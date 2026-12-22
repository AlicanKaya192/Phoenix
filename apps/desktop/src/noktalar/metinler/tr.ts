/** The Turkish strings; every other language has the same keys. */
export const tr = {
  noktalar: "Kontrol noktaları",
  sayi: (sayi: number) => `${sayi} nokta`,
  kapat: "Kontrol noktalarını kapat",
  neden: {
    prompt: "istemden sonra",
    tool: "araçtan sonra",
    before_restore: "geri dönmeden önce",
    before_removal: "kaldırmadan önce",
    other: "elle",
  },
  phoenix: "Phoenix",
  dosya: (sayi: number) => (sayi === 0 ? "değişiklik yok" : `${sayi} dosya`),
  buNoktayaDon: "Bu noktaya dön",
  onizleniyor: "Neyin değişeceğine bakılıyor…",
  aynisi: "Klasör zaten bu noktadaki gibi.",
  yeniNokta: "Şimdiki hâl için önce yeni bir nokta alınır; hiçbir kayıt silinmez.",
  gizliler: ".env ve anahtar dosyaları noktalara girmez.",
  vazgec: "Vazgeç",
  geriYukle: "Geri yükle",
  yukleniyor: "Geri yükleniyor…",
  yuklendi: "Geri yüklendi. Önceki hâl listenin başındaki noktada.",
  dokunulmadi: (sayi: number) =>
    `${sayi} dosyaya dokunulmadı: yerinde kaydı olmayan başka bir şey var.`,
  mesgul: "Bu klasörde bir ajan çalışıyor. Turu bitince ya da durdurunca yeniden dene.",
  olmadi: "Geri yüklenemedi.",
  okunuyor: "Noktalar okunuyor…",
  okunamadi: "Noktalar okunamadı.",
  bos: "Henüz nokta yok. Git deposu olan bir klasörde, her mesajdan ve dosya değiştiren araçtan sonra alınır.",
};

export type NoktaMetinleri = typeof tr;
