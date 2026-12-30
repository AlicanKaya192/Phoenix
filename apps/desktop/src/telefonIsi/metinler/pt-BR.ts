import type { TelefonIsiMetinleri } from "./tr";

export const ptBR: TelefonIsiMetinleri = {
  baslik: "Celular",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan} quer tocar em algo em ${uygulama} no seu celular`,
    write: (ajan: string, uygulama: string) =>
      `${ajan} quer escrever em ${uygulama} no seu celular`,
  },
  yazilacak: "O que será escrito",
  ekrandakiAdi: "Nome na tela:",
  adYok: "A tela não dá nome a este lugar.",
  bilinmeyenUygulama: "um app",
  adimlar: {
    look: "olhou a tela",
    open: "abriu o app",
    tap: "tocou",
    write: "escreveu",
    scroll: "rolou",
    back: "voltou",
    home: "foi para a tela inicial",
  },
};
