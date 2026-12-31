import type { AktarmaMetinleri } from "./tr";

export const en: AktarmaMetinleri = {
  baslik: "Bring chats from other apps",
  nereden: "From",
  dosyadan: "ChatGPT and claude.ai",
  ara: "Search titles and projects",
  sohbet: (n) => (n === 1 ? "1 chat" : `${n} chats`),
  mesaj: (n) => (n === 1 ? "1 message" : `${n} messages`),
  adsiz: "Untitled chat",
  projesiz: "No project",
  projeninHepsi: (ad) => `${ad}: all chats`,
  hepsi: "All",
  burada: "In Phoenix",
  okunuyor: "Reading the chats…",
  yok: (ad) => `There are no ${ad} chats to bring on this computer.`,
  dosyaAnlat:
    "These chats are in your account, not on your computer. Export your data (ChatGPT: Settings, Data controls; claude.ai: Settings, Privacy). Unpack the ZIP file you get by email and choose the folder.",
  klasorSec: "Choose the folder",
  baskaKlasor: "Choose another folder",
  dosyaSorunu: {
    no_chats:
      "No chats were found in this folder. It should contain a file named conversations.json.",
    too_large: "This file is too large to be read.",
    unreadable: "The folder could not be read.",
  },
  nasilSurer: {
    claude:
      "The chat is copied; the original stays where it is. When you write, Claude goes on where it stopped.",
    codex:
      "The chat is copied; the original stays where it is. When you write, Codex goes on where it stopped.",
    gemini:
      "The chat is copied; the original stays where it is. When you write, Gemini gets the text of the conversation and goes on from there.",
    dosya:
      "ChatGPT chats go on with Codex, claude.ai chats with Claude. When you write, the agent gets the text of the conversation.",
  },
  secili: (n) => `${n} selected`,
  vazgec: "Cancel",
  aktar: "Bring them in",
  aktariliyor: "Bringing them in…",
  eksik: (n) =>
    n === 1
      ? "1 chat could not be read; the others are here."
      : `${n} chats could not be read; the others are here.`,
  olmadi: "It did not work. Try again.",
  aktarildi: (ad) => `This chat was brought from ${ad}`,
  asliDuruyor: "The original is still there, unchanged.",
  kapat: "Close",
};
