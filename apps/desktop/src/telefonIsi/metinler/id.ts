import type { TelefonIsiMetinleri } from "./tr";

export const id: TelefonIsiMetinleri = {
  baslik: "Ponsel",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan} ingin mengetuk sesuatu di ${uygulama} pada ponsel Anda`,
    write: (ajan: string, uygulama: string) =>
      `${ajan} ingin menulis di ${uygulama} pada ponsel Anda`,
  },
  yazilacak: "Yang akan ditulis",
  ekrandakiAdi: "Namanya di layar:",
  adYok: "Layar tidak memberi nama tempat ini.",
  bilinmeyenUygulama: "sebuah aplikasi",
  adimlar: {
    look: "melihat layar",
    open: "membuka aplikasi",
    tap: "mengetuk",
    write: "menulis",
    scroll: "menggulir",
    back: "kembali",
    home: "ke layar utama",
  },
};
