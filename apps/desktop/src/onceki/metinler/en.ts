import type { OncekiMetinleri } from "./tr";

export const en: OncekiMetinleri = {
  sordu: "Asked earlier sessions",
  saltOkur: "read only",
  bulunamadi: "No other session has these words.",
  veri: "Text from an earlier session · data",
  maskelendi: (n) => `secrets masked: ${n}`,
  maske: "masked",
  sen: "written by you",
  arac: "asked earlier sessions",
  ayar: "Let agents ask earlier sessions",
  ayarAciklama:
    "An agent reads short parts of the same project's other sessions. A part goes to the provider of the agent that asks, even if that talk was with another provider. Secrets are masked.",
  denetim: "earlier sessions open",
};
