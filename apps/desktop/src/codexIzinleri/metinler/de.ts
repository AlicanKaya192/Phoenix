import type { CodexIzinMetinleri } from "./tr";

export const de: CodexIzinMetinleri = {
  grupNotu: "Was Codex nicht fragt, kann Phoenix nicht prüfen",
  neZamanSorsun: "Wann Codex fragt",
  nereyeYazabilsin: "Wo Codex schreiben darf",
  onay: {
    every_action: {
      ad: "Vor jeder Aktion fragen",
      aciklama: "Fragt dich, bevor ein Befehl läuft oder eine Datei geändert wird.",
    },
    when_needed: {
      ad: "Bei Bedarf fragen",
      aciklama: "Codex entscheidet, wann es fragt; manche Aktionen werden nicht gefragt.",
    },
    never: {
      ad: "Nie fragen",
      aciklama: "Keine Aktion wird gefragt; auch Phoenix kann sie nicht prüfen.",
    },
  },
  yazma: {
    read_only: { ad: "Nur lesen", aciklama: "Liest Dateien und kann keine ändern." },
    project_folder: {
      ad: "In den Projektordner schreiben",
      aciklama: "Ändert nur Dateien im Ordner des gewählten Projekts.",
    },
    everywhere: {
      ad: "Überall schreiben",
      aciklama: "Kann in jedem Ordner ändern, den du auf diesem Computer erreichst.",
    },
  },
  varsayilan: "Standard",
  varsayilanaDon: "Zurück zum Standard",
  kabukNotu: (secenek) => `Außer Codex: Unten ist "${secenek}" gewählt.`,
  uyariSatiri: "Warnung beim Lockern",
  uyariSatiriAciklama: (secenek) =>
    `Für "${secenek}" ausgeschaltet. Schaltest du sie ein, erscheint sie beim Wechsel zu dieser Option wieder.`,
  uyariyiAc: "Warnung wieder einschalten",
  gevsetme: {
    when_needed: {
      baslik: "Soll Codex seltener fragen?",
      ne: "Bei dieser Einstellung entscheidet Codex selbst, welche Aktionen es dir vorlegt.",
      risk: "In den Tests von Phoenix liefen mit dieser Einstellung manche Befehle und Dateiänderungen, ohne je auf einer Freigabekarte zu erscheinen. Was nicht gefragt wird, kann Phoenix nicht prüfen: Auch deine Verbotsregeln und die Warnung vor zerstörerischen Befehlen greifen dann nicht.",
    },
    never: {
      baslik: "Soll Codex nie fragen?",
      ne: "Codex führt Befehle aus und ändert Dateien, ohne dich zu fragen.",
      risk: "Keine Aktion erscheint auf einer Freigabekarte und Phoenix kann keine prüfen: Auch deine Verbotsregeln und die Warnung vor zerstörerischen Befehlen greifen dann nicht. Einen falschen Befehl siehst du erst, nachdem er gelaufen ist.",
    },
    everywhere: {
      baslik: "Soll Codex überall schreiben dürfen?",
      ne: "Codex kann auch Dateien außerhalb des Projektordners ändern.",
      risk: "Dazu gehören deine Dokumente, deine Einstellungsdateien und deine anderen Projekte. Eine Änderung außerhalb des Projekts lässt sich nicht über den Git-Verlauf des Projekts rückgängig machen.",
    },
  },
  degismeyenler: "Was gleich bleibt",
  sorulanOnaydanGecer: "Jede Aktion, die Codex vorlegt, braucht weiter deine Freigabe",
  yazmaYeriDegismez: "Wo Codex schreiben darf, ändert sich nicht",
  komutlarGorunur: "Ausgeführte Befehle erscheinen weiter im Chat",
  sormaZamaniDegismez: "Wann Codex fragt, ändert sich nicht",
  geriDonebilirsin: (secenek) => `Du kannst jederzeit zum Standard zurück: "${secenek}"`,
  birDahaGosterme: "Diese Warnung nicht mehr zeigen",
  birDahaGostermeAciklama:
    "Nur für diese Option. Auf der Sicherheitsseite kannst du sie wieder einschalten.",
  iptal: "Abbrechen",
  yineDeDegistir: "Trotzdem ändern",
  kapat: "Schließen",
};
