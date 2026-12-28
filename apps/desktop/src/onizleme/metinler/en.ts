import type { OnizlemeMetinleri } from "./tr";

export const en: OnizlemeMetinleri = {
  onizleme: "Preview",
  adres: "Address",
  yenile: "Reload",
  kapat: "Close the preview",
  yerel: "local",
  dis: "outside",
  kip: "Preview mode",
  gezin: "Browse",
  tasarim: "Design",
  bosBaslik: "Type your server's address",
  bosAciklama:
    "Only pages on this computer open without asking. What a page loads into itself from elsewhere (fonts, pictures) is not asked about.",
  araclar: {
    ad: "Markup tools",
    sec: "Pick an element",
    pen: "Pen",
    box: "Box",
    text: "Add text",
    geriAl: "Undo the last mark",
    temizle: "Clear the marks",
    secIpucu: "Click an element on the page.",
    cizIpucu: "Draw on the page; a picture of it goes with your message.",
    resimsiz: "Local models take no pictures; you can pick an element.",
  },
  resimleGider:
    "What you write goes as your message, with a picture of the page as you drew on it.",
  goruntuYok: "No picture of the page could be taken. Your marks are still there.",
  secilen: "Picked element",
  disMetin: "text from outside · goes to the agent as data",
  istek: "What should change?",
  nasilGider: "What you write goes as your message, the element's text as data.",
  sohbetYok: "Open a chat to send it.",
  ayri: "The preview runs apart; it cannot reach Phoenix's files or permissions.",
  disBaslik: "Open an outside address?",
  disAciklama: "The preview is going to an address outside this computer:",
  disUyari:
    "The site sees your visit and this computer's IP address. The permission is only for this site and this preview.",
  vazgec: "Cancel",
  ac: "Open",
  politikaKapali: "This computer's policy file blocks outside addresses.",
  acilmaz:
    "This address does not open in the preview. Only http and https pages do, and never Phoenix's own.",
  acilamadi: "The preview could not be opened.",
  gonderilemedi: "The message was not sent. What you wrote is still here.",
  anlat: (ajan) => (ajan === null ? "Tell the agent" : `Tell ${ajan}`),
};
