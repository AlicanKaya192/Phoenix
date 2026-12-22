import type { SecimMetinleri } from "./tr";

export const en: SecimMetinleri = {
  menu: "Agent and model",
  hazir: "ready",
  denenmemis: "ready · untested version",
  giris: "sign-in needed",
  kuruluDegil: "not installed",
  surumEski: "version not supported",
  model: (n) => (n === 1 ? `${n} model` : `${n} models`),
  varsayilan: "default",
  varsayilanModel: "Default model",
  kendisiSecer: (cli) => `${cli} picks it`,
  cipVarsayilan: (ajan) => `${ajan} · default model`,
  yenile: "Refresh the list",
  yukleniyor: (cli) => `${cli} is listing its models`,
  listeYok: "no list",
  alinamadi: "Could not get the model list",
  alinamadiAciklama: (cli) => `${cli} did not give its list. You can start with the default model.`,
  gez: "move",
  sutun: "agent / model",
  sec: "select",
  kapat: "close",
};
