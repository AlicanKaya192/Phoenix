/** The texts of a skill an agent suggests; Turkish is the source language. */
export const tr = {
  baslik: (ad: string) => `Beceri önerisi: ${ad}`,
  ne: "Ajan biten işten bir yöntem çıkardı. Eklemezsen hiçbir şey kaydedilmez.",
  incele: "İncele",
  kapat: "Metni kapat",
  yokSay: "Yok say",
  ekle: "Phoenix’e ekle",
  eklendi: "eklendi",
  yokSayildi: "yok sayıldı",
  eklenemedi: "Beceri eklenmedi",
  grup: "Beceri önerisi",
  ayar: "Ajanlar beceri önerebilsin",
  ayarAciklama:
    "Claude, Codex ya da Gemini biten işten yeniden işe yarayacak bir yöntem çıkarırsa sohbette kart olarak gösterir. Sen eklemeden hiçbir şey kaydedilmez. Yeni başlayan sohbetlerde geçerlidir.",
};

export type OneriMetinleri = typeof tr;
