import type { ProjesizMetinleri } from "./tr";

export const en: ProjesizMetinleri = {
  projesiz: "No project",
  projesizOturum: "Session without a project",
  geciciKlasor: "temporary folder",
  aciklama: "For work that needs no project; the agent starts in an empty temporary folder.",
  basla: "Start without a project",
  yer: "Where the session works",
  yeniSohbet: "New chat",
  acilis: "What shall we talk about?",
  acilisNotu:
    "The agent touches files only in this chat's temporary folder. Commands can reach outside it, so each one is asked of you.",
  hazirlaniyor: "Preparing the temporary folder…",
  hazirlanamadi: "The temporary folder could not be made.",
  yenidenDene: "Try again",
  sinir: "The agent's file tools read and write only in this temporary folder.",
  kabuk:
    "Shell commands can reach outside the folder; Phoenix cannot prevent that, so it asks you about every command.",
  silinmez: "Phoenix does not delete this folder.",
  disariOkur: (ajan) =>
    `${ajan} changes files only in this chat's temporary folder; it can read other files on your computer without asking.`,
  ajanOlmaz: (ajan) =>
    `${ajan} cannot be used without a project: a plugin's agent cannot be kept in this folder.`,
  dosyaEkle: "Add file",
  kopyalandi: (adlar) => `Copied into the session's folder: ${adlar}`,
  sirDosyasi: (ad) => `${ad} was not copied: files of that name hold keys or passwords.`,
  kopyalanamadi: (ad) => `${ad} could not be copied.`,
  eklenemedi: "The file could not be added.",
  okumaEngellendi: "Read blocked: outside the temporary folder",
  yazmaEngellendi: "Write blocked: outside the temporary folder",
  engelAciklama:
    "A session without a project may only use files in its temporary folder. You can add the file to the session or open a new session in the project.",
  onerilenler: "Suggested sessions",
  yerelGecmis: "from local history",
  neden: {
    message_waiting: "Your message did not reach the agent",
    unfinished: "The turn was cut short",
    failed: "The last turn ended with an error",
  },
  surdur: "Continue",
  surdurAdi: (baslik) => `Continue: ${baslik}`,
  yalnizYerel:
    "Suggestions come only from the session history on this computer; nothing is sent anywhere.",
};
