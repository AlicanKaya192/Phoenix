import type { DiscordMetinleri } from "./tr";

export const de: DiscordMetinleri = {
  goster: "Auf Discord anzeigen",
  gosterAciklama:
    "Solange Discord offen ist, zeigt dein Profil, dass du Phoenix nutzt und wie viele Agenten arbeiten. Projektnamen und Nachrichten werden nicht gesendet.",
  calisan: (sayi) => (sayi === 1 ? "1 Agent arbeitet" : `${sayi} Agenten arbeiten`),
  bosta: "Agenten untätig",
};
