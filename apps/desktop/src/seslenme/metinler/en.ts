import type { SeslenmeMetinleri } from "./tr";

export const en: SeslenmeMetinleri = {
  kime: "Who to call",
  onaGider: "Gets the last reply and what you write",
  onunlaBaslar: "The chat starts with it",
  hazirDegil: (ad: string) =>
    `${ad} is not available now. You can connect it in Settings › Accounts and models.`,
  turSuruyor: "Wait until this turn ends to call another agent.",
  eklerGitmez: "Pictures and files do not go to another agent. Remove them and send again.",
};
