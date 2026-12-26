import type { WebSayfasiMetinleri } from "./tr";

export const en: WebSayfasiMetinleri = {
  baslik: "Open Phoenix in your browser",
  ayar: "Let a browser tab in",
  aciklama:
    "You use Phoenix in a tab of the browser on this computer. Phoenix itself has to stay open.",
  adres: "New tab",
  adresAciklama: (adres) => `Opens at ${adres}. This button is the only way in.`,
  portYok: "No free port was found. Turn it off and on again.",
  ac: "Open in browser",
  karar: "Let a tab give permissions and change settings",
  kararAciklama:
    "While this is off, you answer permission cards and change settings in the Phoenix window only. If you turn it on, anyone at the tab can give permissions in your name.",
  sekmeler: (sayi) => (sayi === 1 ? "1 tab was let in" : `${sayi} tabs were let in`),
  sekmelerAciklama: "A tab that is sent out closes its chats; to come back you open it again.",
  cikar: "Send all out",
  uyari: {
    baslik: "Let a browser tab in",
    ne: "The tab you open reads your chats, writes messages and starts new chats.",
    risk: "As long as you leave the tab open, anyone who sits down at the computer can see your chats.",
    koruma: "Protection",
    korumalar: [
      "127.0.0.1 only; no other device on the network can connect",
      "A tab comes in with an address that works once and for one minute",
      "Other web pages and programs cannot come in",
      "Permissions and settings stay in the Phoenix window unless you open them too",
    ],
    vazgec: "Cancel",
    ac: "Turn on",
    kapat: "Close",
  },
  okunamadi: "The browser setting could not be looked at",
  degismedi: "The browser setting did not change",
  acilamadi: "The tab could not be opened",
  sorun: {
    locked_by_policy: "This computer's policy file does not allow it.",
    not_open: "The page is closed right now. Turn it off and on again.",
    no_files: "The files of the page were not found. Restart Phoenix.",
  },
  politika: "The policy turns the browser tab off.",
  denetimKarar: "a tab can give permissions",
  sekme: {
    penceredeCevapla: "Answer in the Phoenix window",
    pencerede: "This is done in the Phoenix window.",
    yetki: (yol) =>
      `This tab reads and writes chats. To use permissions and settings here too, allow it in the Phoenix window under ${yol}.`,
    kabuk: "What opens a window on the computer does not work in a browser.",
    kapat: "Close",
    disarida: "This tab has not been let in",
    disaridaAciklama: (yol) =>
      `In the Phoenix window, go to ${yol} and press “Open in browser”. The address works once; reloading the tab keeps it in.`,
    kopuk: "Phoenix cannot be reached",
    kopukAciklama:
      "Phoenix may be closed, or browser access turned off. Open Phoenix and open this tab from there again.",
  },
};
