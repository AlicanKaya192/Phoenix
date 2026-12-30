export const tr = {
  baslik: "Telefon",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan}, telefonunda ${uygulama} içinde bir yere dokunmak istiyor`,
    write: (ajan: string, uygulama: string) =>
      `${ajan}, telefonunda ${uygulama} içine yazmak istiyor`,
  },
  yazilacak: "Yazılacaklar",
  ekrandakiAdi: "Ekrandaki adı:",
  adYok: "Ekran buranın adını vermiyor.",
  bilinmeyenUygulama: "bir uygulama",
  adimlar: {
    look: "ekrana baktı",
    open: "uygulamayı açtı",
    tap: "dokundu",
    write: "yazdı",
    scroll: "kaydırdı",
    back: "geri gitti",
    home: "ana ekrana döndü",
  },
};

export type TelefonIsiMetinleri = typeof tr;
