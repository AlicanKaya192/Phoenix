import type { TelefonIsiMetinleri } from "./tr";

export const de: TelefonIsiMetinleri = {
  baslik: "Telefon",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan} möchte auf deinem Telefon in ${uygulama} etwas antippen`,
    write: (ajan: string, uygulama: string) =>
      `${ajan} möchte auf deinem Telefon in ${uygulama} etwas schreiben`,
  },
  yazilacak: "Was geschrieben wird",
  ekrandakiAdi: "Auf dem Bildschirm heißt es:",
  adYok: "Der Bildschirm nennt diese Stelle nicht.",
  bilinmeyenUygulama: "einer App",
  adimlar: {
    look: "hat auf den Bildschirm geschaut",
    open: "hat die App geöffnet",
    tap: "hat getippt",
    write: "hat geschrieben",
    scroll: "hat gescrollt",
    back: "ist zurückgegangen",
    home: "ist zum Startbildschirm gegangen",
  },
};
