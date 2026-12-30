import type { TelefonIsiMetinleri } from "./tr";

export const ru: TelefonIsiMetinleri = {
  baslik: "Телефон",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan} хочет нажать на элемент в приложении ${uygulama} на вашем телефоне`,
    write: (ajan: string, uygulama: string) =>
      `${ajan} хочет написать в приложении ${uygulama} на вашем телефоне`,
  },
  yazilacak: "Что будет написано",
  ekrandakiAdi: "Название на экране:",
  adYok: "Экран не называет это место.",
  bilinmeyenUygulama: "без названия",
  adimlar: {
    look: "посмотрел на экран",
    open: "открыл приложение",
    tap: "нажал",
    write: "написал",
    scroll: "прокрутил",
    back: "вернулся назад",
    home: "вышел на главный экран",
  },
};
