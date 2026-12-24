import type { ReactNode } from "react";
import type { Sarici } from "../../dil/dil";

/** Branches of a session and where sessions come from (v5d.py `tree`). */
export const tr = {
  agac: "Oturum ağacı",
  catalla: "Buradan çatalla",
  catal: (baslik: string) => `Çatal: ${baslik}`,
  catalSayisi: (sayi: number) => `${sayi} çatal`,
  kapat: "Kapat",
  okunuyor: "Oturum ağacı okunuyor…",
  okunamadi: "Oturum ağacı okunamadı.",
  dallar: "Dallar",
  asil: (mesaj: number) => `asıl oturum · ${mesaj} mesaj`,
  ayrildi: (saat: string, mesaj: number) => `${saat} mesajından ayrıldı · ${mesaj} mesaj`,
  listedeDegil: "listeden kaldırıldı",
  ozetYok: "Bu dalın özeti yok.",
  yaklasik: (token: string) => `yaklaşık ${token} token`,
  ozetleyen: "Özeti yazan model",
  ozetCikar: "Özet çıkar",
  ozetCikiyor: "Özet çıkarılıyor…",
  yenidenOzet: "Yeniden çıkar",
  ozetKunyesi: (model: string, token: string) => `Dal özeti · ${model} · ${token} token harcandı`,
  ozetEskidi: "Dal bu özetten sonra ilerledi.",
  ozetOlmadi: "Özet çıkarılamadı. Oturumların hiçbirine bir şey yazılmadı.",
  soyagaci: "Soyağacı · kim kimi başlattı",
  sen: "Sen",
  oturumuActi: "oturumu açtı",
  senin: "senin isteğinle",
  devirle: (ad: string) => `← ${ad}`,
  tasimayla: (ad: string) => `← ${ad} · taşındı`,
  catalIle: (ad: string) => `← ${ad} · çatal`,
  kayitDegismez: "Çatal asıl oturumun kaydını değiştirmez.",
  dosyalarOrtak: "Dosyalar çatallanmaz: iki oturum da aynı klasörde çalışır.",
  desteklenmeyen: "Çatallamayı desteklemeyen CLI'larda düğme görünmez.",
  /** `sar` draws the time in bold. */
  ayrildigiYer: (saat: string, sar: Sarici): ReactNode[] => [
    "Asıl oturumdaki ",
    sar(saat),
    " mesajından ayrıldı",
  ],
  asilDegismez: "asıl oturumun kaydı değişmez",
  asilaGit: "Asıl oturuma git",
  basladi: "Çatal burada başladı",
  kopya:
    "CLI geçmişi değil, özetlenmemiş kopya: yukarıdaki mesajlar ilk mesajınla birlikte ajana veri olarak verilir.",
  disaridaKalan: (sayi: number) => `en eski ${sayi} mesaj alınmadı`,
  oncekiler: (sayi: number) => `Önceki ${sayi} mesajı göster`,
  acilamadi: "Çatal açılamadı.",
};

export type AgacMetinleri = typeof tr;
