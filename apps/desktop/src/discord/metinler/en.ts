import type { DiscordMetinleri } from "./tr";

export const en: DiscordMetinleri = {
  goster: "Show on Discord",
  gosterAciklama:
    "While Discord is open, your profile shows that you use Phoenix and how many agents are working. Project names and messages are not sent.",
  calisan: (sayi) => (sayi === 1 ? "1 agent working" : `${sayi} agents working`),
  bosta: "Agents idle",
};
