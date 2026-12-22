import type { ReactNode } from "react";
import type { Sarici } from "../../dil/dil";
import { ayrilmaEki, bulunmaEki, ilgiEki, yonelmeEki } from "../../dil/turkce";

/** `zaman` ends with the time of `an`, whose last spoken number takes the ending. */
const zamanda = (zaman: string, an: Date) =>
  `${zaman}${bulunmaEki(an.getMinutes() || an.getHours())}`;

export const tr = {
  kopyala: "Kopyala",
  devret: "Devret",
  devretIpucu: "Bu cevap ve notun seçtiğin oturuma gider",
  baslik: "İşi devret",
  kapat: "Kapat",
  iptal: "İptal",
  alici: (proje: string) => `Alıcı · ${proje} oturumları`,
  calisiyor: "çalışıyor",
  bosta: "boşta",
  durmus: "durmuş",
  yeniOturum: "Yeni oturum aç ve devret",
  yeniOturumAciklama: "Alıcı ajanı sen seçersin",
  aliciAjan: "Alıcı ajan",
  durmusNotu: (ad: string) => `${ad} durmuş: devir gelince oturum kaldığı yerden sürdürülür.`,
  calisanNotu: "Çalışan bir alıcıya, turu bitince teslim edilir.",
  not: "Not",
  notYardimi: "Alıcı önce notunu okur. Not ya da biten bir cevap yoksa devir gönderilmez.",
  gidecek: "Alıcıya gidecek · bu sırayla",
  notun: "Notun",
  notunYeri: "solda yazdığın metin",
  gonderenSatiri: "Gönderen satırı",
  gonderenAciklama: (ad: string) => `${ad} ve bu oturumun kimliği. Bunu model değil Phoenix yazar.`,
  sonCevap: (ad: string) => `${ad}${ilgiEki(ad)} son biten cevabı`,
  notunYine: "Notun, sonda bir kez daha",
  veri: "ekip arkadaşından gelen veri",
  talimatDegil: "talimat değil",
  gitmeyenler: "Gitmeyenler",
  gitmeyenMesajlar: "Önceki mesajlar ve araç çıktıları",
  gitmeyenDosyalar: "Dosyalar ve ekler",
  gitmeyenYarim: "Süren turun yarım cevabı",
  onceKayit: "Devir önce kayda yazılır, sonra teslim edilir.",
  gonderilemedi: "Devir gönderilemedi: alıcı başlatılamadı ya da artık yok.",
  ajanaDevret: (ad: string) => `${ad}${yonelmeEki(ad)} devret`,
  /** The receiver as the sentences below need it. */
  aliciya: (ad: string, kalin: Sarici): ReactNode[] => [kalin(ad), yonelmeEki(ad)],
  /** The receiver runs the same agent as the sender. */
  baskaOturuma: (ad: string, kalin: Sarici): ReactNode[] => ["başka bir ", kalin(ad), " oturumuna"],
  devretti: (kimden: ReactNode, alici: ReactNode[]): ReactNode[] => [
    kimden,
    " işi ",
    ...alici,
    " devretti",
  ],
  devrediyor: (kimden: ReactNode, alici: ReactNode[]): ReactNode[] => [
    kimden,
    " işi ",
    ...alici,
    " devrediyor",
  ],
  devredemedi: (kimden: ReactNode, alici: ReactNode[]): ReactNode[] => [
    kimden,
    " işi ",
    ...alici,
    " devredemedi",
  ],
  teslimEdildi: "teslim edildi",
  bekliyor: "bekliyor",
  teslimEdilemedi: "teslim edilemedi",
  teslimCumlesi: (zaman: string, an: Date) => `${zamanda(zaman, an)} teslim edildi.`,
  surdurulduCumlesi: (zaman: string, an: Date) =>
    `${zamanda(zaman, an)} teslim edildi; oturum kaldığı yerden sürdürüldü.`,
  beklemeCumlesi: "Kayda yazıldı; alıcı turunu bitirince teslim edilecek.",
  hataCumlesi: "Oturum başlatılamadı ya da kapandı. Notun alıcı sohbetin kaydında duruyor.",
  aliciyiAc: "Alıcının sohbetini aç",
  yenidenDevret: "Yeniden devret",
  gelen: (ad: string) => `${ad}${ayrilmaEki(ad)} devir`,
  tamaminiGoster: "Tamamını göster",
  dahaAz: "Daha az göster",
  kimlikNotu: "Gönderen kimliğini Phoenix yazdı; devir iki sohbetin kaydında da duruyor.",
  siradaDevir: (sayi: number) => `Sırada ${sayi} devir`,
  siraNotu: "Kayda yazıldı · tur bitince teslim edilir",
};

export type DevirMetinleri = typeof tr;
