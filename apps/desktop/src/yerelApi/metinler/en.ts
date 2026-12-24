import type { YerelApiMetinleri } from "./tr";

export const en: YerelApiMetinleri = {
  baslik: "Local API",
  ayar: "Let scripts on this computer ask Phoenix",
  aciklama:
    "A script of your own reads your chats or listens for what happens. It cannot start a chat, write a message or give a permission.",
  adres: "Address",
  adresAciklama: "Reached from this computer only.",
  portYok: "No free port was found. Turn it off and on again.",
  anahtarlar: {
    read: {
      ad: "Read key",
      aciklama: "Reads the list of chats, how they stand and what was written.",
    },
    notify: {
      ad: "Notification key",
      aciklama: "Only hears that something happened; it sees nothing that was written.",
    },
  },
  yok: "not created",
  olustur: "Create",
  yenile: "Renew",
  yenileIpucu: "Creates a new key; the old one stops working at once.",
  kaldir: "Remove",
  kopyala: "Copy",
  kopyalandi: "Copied",
  kasa: "The keys are kept in the operating system's keychain.",
  nasil: (baslik) => `The script sends the key in the ${baslik} header. It can ask for:`,
  sorular: {
    status: "how many agents work and how many wait for you",
    sessions: "the chats and how they stand",
    messages: "what was written in a chat",
    events: "what happens, live (with the notification key)",
  },
  sohbetYeri: "chat",
  uyari: {
    baslik: "Turn on the local API",
    ne: "Any program that knows a key can ask Phoenix, as long as it runs on this computer.",
    risk: "A program that gets hold of the read key can read all your chats. Give it only to your own scripts.",
    koruma: "Protection",
    korumalar: [
      "127.0.0.1 only; no other device on the network can connect",
      "Web pages are refused even if they know a key",
      "Separate keys for reading and notifications; neither exists until you create it",
      "No key can start work or give a permission",
    ],
    vazgec: "Cancel",
    ac: "Turn on",
    kapat: "Close",
  },
  okunamadi: "The local API could not be looked at",
  degismedi: "The local API did not change",
  sorun: {
    locked_by_policy: "This computer's policy file does not allow it.",
    vault_failed: "The operating system's keychain did not answer.",
    key_missing: "This key no longer exists. Create it again.",
  },
  politika: "The policy turns the local API off.",
  denetimOkur: "there is a read key",
};
