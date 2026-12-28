import type { CanliMetinleri } from "./tr";

export const en: CanliMetinleri = {
  ad: "Live code and results",
  kod: "Code",
  sonuc: "Result",
  gizle: "Hide",
  onceki: "Previous",
  sonraki: "Next",
  kodYok: "The code appears here once the agent writes a file.",
  sonucYok:
    "The result appears here once the agent runs a command. The numbers of a training are drawn as lines.",
  calisiyor: "Running…",
  ciktiYok: "It ended without any output.",
  olcum: (ad, sayi) => `${ad}, ${sayi} values`,
};
