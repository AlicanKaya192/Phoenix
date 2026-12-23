import type { TaslakMetinleri } from "./tr";

export const de: TaslakMetinleri = {
  baslik: "Einstellungsentwurf",
  uygulanamaz: "Dieser Entwurf kann nicht übernommen werden",
  hal: {
    acik: "nicht übernommen",
    eskidi: "durch einen neueren ersetzt",
    saved: "gespeichert",
    dismissed: "abgebrochen",
    undone: "rückgängig gemacht",
  },
  fark: "Änderung",
  zatenBoyle: "schon so",
  uymuyor: "kein möglicher Wert",
  listeninDisinda: "nicht auf der Liste",
  degistirmez: "nicht per Entwurf änderbar",
  izinlerKapali:
    "Ein Entwurf kann Sicherheits- und Berechtigungseinstellungen nicht ändern; das machst du selbst in den Einstellungen.",
  digerleriKapali:
    "Ein Entwurf kann nur die Darstellung ändern; alles andere änderst du selbst in den Einstellungen.",
  listeDisi:
    "Ein Entwurf kann nur die Darstellungseinstellungen auf seiner Liste ändern. Berechtigungskarten, Warnungen, Hooks, MCP, Routinen und die Richtlinie stehen nicht darauf.",
  degerUymuyor: "Der vorgeschlagene Wert liegt außerhalb der Grenzen dieser Einstellung.",
  degismez: "Ohne „Speichern“ ändert sich keine Einstellung.",
  geriAlinca: "Beim Rückgängigmachen gelten wieder die Einstellungen von vor diesem Entwurf.",
  geriAl: "Rückgängig machen",
  kapat: "Schließen",
  olmadi:
    "Das hat nicht geklappt: Der Entwurf wurde vielleicht inzwischen geändert oder geschlossen. Keine Einstellung wurde geändert.",
  alanlar: {
    permission_cards: "Berechtigungskarten",
    policy_file: "Richtliniendatei",
    hooks: "Hook",
    mcp_servers: "MCP-Server",
    routines: "Routine",
    vault: "Vault",
    accounts: "Konten",
    sounds: "Töne",
    language: "Anzeigesprache",
  },
};
