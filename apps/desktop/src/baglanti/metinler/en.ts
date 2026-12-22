import type { BaglantiMetinleri } from "./tr";

export const en: BaglantiMetinleri = {
  ilkBaslik: "Connect an agent to start",
  baslik: "Connect an agent",
  kopukBaslik: "No agent is connected right now",
  kopukAciklama:
    "Your sessions are kept. Once an agent is connected, you carry on where you left off.",
  hazir: "Ready",
  girisGerekli: "Sign-in needed",
  kuruluDegil: "Not installed",
  desteklenmiyor: "Version not supported",
  denenmemis: "Version not tested",
  pathteYok: "not on PATH",
  girisYapildi: "signed in",
  hazirMetni: "Connected. Usage appears in the sidebar with the answer to your first message.",
  girisMetni: (urun) =>
    `You sign in on ${urun}’s own screen. The card updates itself when you are done.`,
  yokMetni:
    "Not found on this computer. Phoenix does not install it for you; it opens the install page in your browser.",
  eskiMetni: (kurulu, enAz) =>
    `Installed ${kurulu}, at least ${enAz} is needed. No session starts until the CLI is updated.`,
  yeniMetni: (denenen) =>
    `The newest tested version is ${denenen}. It connects; if an unrecognised permission request arrives, the session stops.`,
  basla: (ad) => `Start with ${ad}`,
  nasilGuncellerim: "How do I update it",
  uyariylaBaglan: "Connect with a warning",
  yerTutucu: "Connect an agent before you write",
  ipucu: (proje) => `${proje} · permissions: ask every time`,
  ajanBagliDegil: "No agent connected",
  hazirYok: "0 ready",
  bagliAjanYok: "no agent connected",
};
