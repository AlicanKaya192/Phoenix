import type { TelefonIsiMetinleri } from "./tr";

export const fr: TelefonIsiMetinleri = {
  baslik: "Téléphone",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan} veut toucher un élément dans ${uygulama} sur votre téléphone`,
    write: (ajan: string, uygulama: string) =>
      `${ajan} veut écrire dans ${uygulama} sur votre téléphone`,
  },
  yazilacak: "Ce qui sera écrit",
  ekrandakiAdi: "Nom affiché à l’écran :",
  adYok: "L’écran ne donne pas de nom à cet endroit.",
  bilinmeyenUygulama: "une application",
  adimlar: {
    look: "a regardé l’écran",
    open: "a ouvert l’application",
    tap: "a touché",
    write: "a écrit",
    scroll: "a fait défiler",
    back: "est revenu en arrière",
    home: "est revenu à l’accueil",
  },
};
