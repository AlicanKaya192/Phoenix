import { bulunmaEki } from "../../dil/turkce";

export const tr = {
  kullanim: "Kullanım",
  kullanilan: "kullanılan",
  kullanildi: "kullanıldı",
  doldu: "doldu",
  bilinmiyor: "bilinmiyor",
  ilkMesajla: "ilk mesajla gelir",
  yenilendi: "yenilendi",
  bagliDegil: "bağlı değil",
  bagli: "bağlı",
  degerYok: "Henüz değer yok",
  tekPencere: "CLI tek pencere bildirdi",
  bagla: "Bağla",
  haftalik: "haftalık",
  sonBilinen: "Son bilinen",
  azOnce: "az önce",
  ilkMesajNotu: "Kullanım, ilk mesajının cevabıyla gelir. Phoenix tahmin yürütmez.",
  eskiNotu: "Yeni değer sonraki mesajın cevabıyla gelir.",
  yenilendiNotu: "Yenilendi; yeni değer sonraki mesajın cevabıyla gelir.",
  daralt: "Kullanımı daralt",
  genislet: "Kullanımı genişlet",
  saatlik: (n: number) => `${n} saatlik`,
  gunluk: (n: number) => `${n} günlük`,
  pencere: (ad: string) => `${ad} pencere`,
  /** `zaman` ends with the time of `an`, whose last spoken number takes the ending. */
  yenilenir: (zaman: string, an: Date) =>
    `${zaman}${bulunmaEki(an.getMinutes() || an.getHours())} yenilenir`,
  kalanGun: (gun: number, saat: number) => `${gun} gün ${saat} sa sonra`,
  kalanSaat: (saat: number, dk: number) => `${saat} sa ${dk} dk sonra`,
  kalanDakika: (dk: number) => `${dk} dk sonra`,
  dkOnce: (n: number) => `${n} dk önce`,
  saOnce: (n: number) => `${n} sa önce`,
  gunOnce: (n: number) => `${n} gün önce`,
  bildirdi: (cli: string) => `${cli} bildirdi`,
  dolduNotu: (cli: string) => `${cli} ek kullanımla sürebilir.`,
};

export type KullanimMetinleri = typeof tr;
