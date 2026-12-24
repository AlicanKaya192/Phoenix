import type { ResimMetinleri } from "./tr";

export const en: ResimMetinleri = {
  baslik: "Screenshots",
  ayar: "Add screenshots to messages",
  aciklama:
    "The composer gets a button; a picture of the one window you pick is added to the message.",
  uyari:
    "Secrets shown in the window may reach the agent. You see the picture first, no agent gets it until you send it, and Phoenix doesn't keep it.",
  ekle: "Add a screenshot",
  pencereler: "Which window?",
  bakiliyor: "Looking at the windows…",
  pencereYok: "No open window can be captured.",
  desteklenmiyor: "Screenshots aren't available on this system yet.",
  alinamadi: "This window couldn't be captured. Make sure it is open and not minimized.",
  yerelOlmaz: "Pictures can't be sent to local models.",
  buyut: "Show larger",
  cikar: "Remove",
  onizleme: "The picture the agent will get",
  kapat: "Close",
  gonderilmedi: "The picture is gone, so the message wasn't sent. Remove it and add it again.",
  dolu: "A message takes up to 4 pictures.",
  gonderilen: (n) => (n === 1 ? "1 screenshot" : `${n} screenshots`),
};
