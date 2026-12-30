import type { TelefonIsiMetinleri } from "./tr";

export const en: TelefonIsiMetinleri = {
  baslik: "Phone",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan} wants to tap something in ${uygulama} on your phone`,
    write: (ajan: string, uygulama: string) =>
      `${ajan} wants to write in ${uygulama} on your phone`,
  },
  yazilacak: "What will be written",
  ekrandakiAdi: "On the screen it is called:",
  adYok: "The screen gives this place no name.",
  bilinmeyenUygulama: "an app",
  adimlar: {
    look: "looked at the screen",
    open: "opened the app",
    tap: "tapped",
    write: "wrote",
    scroll: "scrolled",
    back: "went back",
    home: "went to the home screen",
  },
};
