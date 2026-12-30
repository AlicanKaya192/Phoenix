import type { DiscordMetinleri } from "./tr";

export const fr: DiscordMetinleri = {
  goster: "Afficher sur Discord",
  gosterAciklama:
    "Quand Discord est ouvert, votre profil indique que vous utilisez Phoenix et combien d'agents travaillent. Les noms de projets et les messages ne sont pas envoyés.",
  calisan: (sayi) => (sayi === 1 ? "1 agent au travail" : `${sayi} agents au travail`),
  bosta: "Agents inactifs",
};
