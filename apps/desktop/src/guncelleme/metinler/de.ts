import type { GuncellemeMetinleri } from "./tr";

export const de: GuncellemeMetinleri = {
  hazir: (surum) => `Phoenix ${surum} ist bereit`,
  yenilikler: "Neuerungen",
  yeniliklerBaslik: (surum) => `Neu in Phoenix ${surum}`,
  guncelle: "Aktualisieren",
  iniyor: (surum) => `Phoenix ${surum} wird geladen`,
  indiriliyor: (surum) => `Phoenix ${surum} wird heruntergeladen`,
  goster: "Anzeigen",
  bekliyor: (surum) => `Phoenix ${surum} wird installiert, sobald die Agenten fertig sind`,
  simdiKur: "Jetzt installieren",
  guncellendi: (surum) => `Auf Phoenix ${surum} aktualisiert`,
  yarim: (surum) => `Phoenix ${surum} konnte nicht installiert werden`,
  yenidenDene: "Erneut versuchen",
  kaldi: (sure) => `noch ${sure}`,
  imza: "Wird erst installiert, wenn die Signatur geprüft ist.",
  vazgec: "Abbrechen",
  arkada: "Im Hintergrund fortsetzen",
  kuruluyor: (surum) => `Phoenix ${surum} wird installiert`,
  kuruluyorAlt: "Phoenix schließt sich und öffnet sich gleich mit der neuen Version.",
  calisiyor: (sayi) => (sayi === 1 ? `${sayi} Agent arbeitet` : `${sayi} Agenten arbeiten`),
  calisiyorAlt: "Für die Installation startet Phoenix neu.",
  bitince: "Installieren, wenn die Agenten fertig sind",
  onerilen: "empfohlen",
  durdur: "Jetzt anhalten und installieren",
  durdurAlt: "Ein angefangener Durchgang wird gespeichert und lässt sich später fortsetzen.",
  kapat: "Schließen",
  enYeni: "Phoenix ist aktuell",
  bakiliyor: "Wird geprüft …",
  ulasilamadi:
    "Es ließ sich nicht prüfen, ob es eine neue Version gibt. Prüfe deine Internetverbindung.",
  neden: {
    unreachable: "Die neue Version konnte nicht geladen werden. Prüfe deine Internetverbindung.",
    not_ours: "Die geladene Datei ist nicht von Phoenix signiert. Sie wurde nicht installiert.",
    stopped: "Der Download wurde angehalten.",
    core_busy:
      "Die Agenten haben nicht rechtzeitig angehalten. Die Installation hat nicht begonnen.",
    not_installed: "Die Installation konnte nicht gestartet werden.",
    no_permission:
      "Das Telefon erlaubt Phoenix nicht, Apps zu installieren. Erlaube es auf der geöffneten Seite und versuche es noch einmal.",
  },
};
