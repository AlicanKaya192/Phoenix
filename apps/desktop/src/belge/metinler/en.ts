import type { BelgeMetinleri } from "./tr";

export const en: BelgeMetinleri = {
  yorum: "Your comment",
  yerTutucu: "What should change here?",
  gonder: (ajan) => `Send to ${ajan}`,
  vazgec: "Cancel",
  gitmedi: "The comment was not sent. What you wrote is still here.",
  modelSonra: "The agent is working: another model starts with the next turn.",
  ipucu: "Click a part, write what should change, and only that part is changed.",
  duzenlemeIpucu: "Click a part to change its form by hand, or write what should change.",
  kaydedilmedi:
    "The change was not kept: the document has changed meanwhile. This is how it is now.",
  bicim: "Format",
  bicimler: { kalin: "Bold", italik: "Italic", baslik: "Heading", liste: "List" },
  baglanti: "Link",
  adres: "Address of the link",
  baglantiYap: "Add the link",
  genislik: "Panel width",
  genislikIpucu: "Drag to change the width, double-click to reset it",
};
