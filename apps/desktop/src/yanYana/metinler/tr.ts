import type { ReactNode } from "react";
import type { Sarici } from "../../dil/dil";

/** The side-by-side sessions' texts; Turkish is the source language. */
export const tr = {
  duzen: "Bölme düzeni",
  bolmeSayisi: (sayi: number) => `${sayi} bölme`,
  bolme: (no: number, ad: string) => `${no}. bölme: ${ad}`,
  bolmeNo: (no: number) => `${no}. bölme`,
  bos: "boş",
  bosBolme: "Boş bölme",
  menu: "Bölme menüsü",
  tekBasina: "Tek başına aç",
  degistir: "Başka oturumla değiştir",
  kapat: "Bölmeyi kapat",
  kapatNotu: "Oturum kapanmaz; kenar çubuğunda çalışmayı sürdürür.",
  haller: {
    calisiyor: "Çalışıyor",
    onay: "Onay bekliyor",
    sira: "Sıra bekliyor",
    askida: "Askıda",
    bosta: "Boşta",
    bitti: "Bitti",
  },
  burayaYaziyorsun: "buraya yazıyorsun",
  oturumAra: "Oturum ara",
  sonucYok: "Eşleşen oturum yok",
  baskaOturumYok: "Açılacak başka oturum yok",
  yeniOturum: "Yeni oturum",
  yeniNotu: "İlk mesajını aşağıya yaz; oturum bu bölmede başlar.",
  baskaOturumAc: "Başka oturum aç",
  surukleNotu: "Kenar çubuğundan bir oturumu buraya da sürükleyebilirsin.",
  /** Follows the name of the session in the focused pane. */
  hedef: "bölmesine yazıyorsun",
  hedefBos: "yazarsan yeni oturum başlar",
  hedefSaltOkunur: "yalnızca okunur",
  tusEnter: "Enter",
  bolmeDegistirir: "bölme değiştirir",
  yerTutucu: "Bu bölmedeki oturuma yaz",
  yerTutucuBos: "Yeni oturumun ilk mesajını yaz ya da yukarıdan bir oturum seç",
  yerTutucuSaltOkunur: "Bu oturum yalnızca okunur; buradan yazılamaz",
  rakamNotu: "Yanıtlamak için seçeneğe tıkla; rakam tuşları yalnızca yazdığın bölmede çalışır.",
  sekmede: "Sekmede",
  sekmeler: "Sekmedeki bölmeler",
  onay: "onay",
  kenariAc: "Kenar çubuğunu aç",
  acikKalir: "Açık oturum burada kalır",
  birak: "Buraya bırak: yan yana aç",
  birakSonuc: (ad: string, kalin: Sarici): ReactNode[] => [
    kalin(ad),
    " 2. bölme olur ve yazı oraya geçer.",
  ],
  birakNotu: "Sürüklemeden de olur: başlıktaki düzen düğmeleri ya da boş bölmeden oturum seçmek.",
  bolmeyeBirak: "Buraya bırak",
};

export type YanYanaMetinleri = typeof tr;
