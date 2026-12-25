import type { ReactNode } from "react";

/** The texts of the messages for later and of the wait for usage; Turkish is the source language. */
export const tr = {
  zamanla: "Mesajı zamanla",
  zamaniDegistir: "Zamanı değiştir",
  zamaniKaldir: "Zamanı kaldır",
  gonderilecek: (an: string) => `${an} gönderilecek`,
  ipucu: (proje: string) => `${proje} · zamanlanan mesaj · Ctrl Enter zamanlar`,
  hazir: {
    saat: "Bir saat sonra",
    aksam: "Akşam",
    sabah: "Sabah",
    kota: "Kota yenilenince",
  },
  baskaZaman: "Başka bir zaman",
  gun: "Gün",
  saat: "Saat",
  sec: "Seç",
  baslik: (sayi: number) => `Zamanlanmış ${sayi} mesaj`,
  burada: "gönderilmeden önce burada durur",
  duzenle: "Düzenle",
  iptal: "İptal",
  simdiGonder: "Şimdi gönder",
  duzenleBaslik: "Zamanlanmış mesajı düzenle",
  mesaj: "Mesaj",
  zaman: "Zaman",
  kaydet: "Kaydet",
  tutulan: {
    missed: "Zamanı geldiğinde Phoenix çalışmıyordu. Gönderilmedi.",
    not_taken: "Ajana iletilemedi. Gönderilmedi.",
    locked_by_policy: "Bu bilgisayarın politika dosyası izin vermiyor. Gönderilmedi.",
  },
  kotaBekler: (an: string | null) =>
    an === null
      ? "Kota doldu, yenilenme zamanı bilinmiyor. Yenilenince gönderilir."
      : `Kota doldu, yenilenme: ${an}. Yenilenince gönderilir.`,
  eksiz: "Dosya ya da resim eklenmiş mesaj zamanlanamaz.",
  politika: "Bu bilgisayarın politika dosyası zamanlanmış mesajlara izin vermiyor.",
  olmadi: "Phoenix bunu yapamadı. Yeniden dene.",
  redler: {
    no_such_message: "Bu mesaj artık listede değil; gönderilmiş ya da iptal edilmiş.",
    no_such_chat: "Bu sohbet artık yok.",
    no_text: "Mesaj boş olamaz.",
    too_long: "Mesaj fazla uzun.",
    too_many: "Daha fazla mesaj zamanlanamaz. Önce birini iptal et.",
    holds_secret: "Metinde şifre ya da anahtara benzeyen bir şey var. Onu çıkar.",
    bad_time: "Bir yıl içinde, henüz geçmemiş bir zaman seç. Saati 09:00 gibi yaz.",
    locked_by_policy: "Bu bilgisayarın politika dosyası buna izin vermiyor.",
  },
  gorev: {
    baslatti: (ad: ReactNode): ReactNode[] => [ad, " görevi bu sohbeti başlattı"],
    kosullar: "gözetimsiz · sıkı kip",
    bekliyor: "Görev bekliyor",
    beri: (an: string) => `bekleme başlangıcı: ${an}`,
    kota: "Kota",
    doldu: (an: string | null) =>
      an === null ? "doldu, yenilenme zamanı bilinmiyor" : `doldu, yenilenme: ${an}`,
    bilinmiyor: "bilinmiyor",
    yuzde: (yuzde: number) => `%${yuzde} kullanıldı`,
    kartBaslik: (ajan: string) => `${ajan} kullanım kotası doldu`,
    yenilenme: (an: string, program: string) => `yenilenme: ${an} · ${program} bildirdi`,
    yenilenmeBilinmiyor: "yenilenme zamanı bilinmiyor",
    surer: "Görev burada bekliyor; kota yenilenince kaldığı yerden kendiliğinden sürer.",
    sorulur:
      "Görev burada bekliyor. Phoenix yenilenme zamanını tahmin etmez: kotayı ara ara sorar, yenilenince görev kaldığı yerden sürer.",
    durdur: "Görevi durdur",
    dene: "Şimdi dene",
  },
};

export type SonraMetinleri = typeof tr;
