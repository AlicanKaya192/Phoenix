import type { GozlemciMetinleri } from "./tr";

export const de: GozlemciMetinleri = {
  baslik: "Beobachter-Agent",
  ayar: "Ein zweites Modell die Werkzeugaufrufe beobachten lassen",
  aciklama: "Es schreibt eine Warnung in den Chat, wenn etwas verdächtig aussieht.",
  modelYok: "Wähle zuerst ein Modell.",
  model: "Modell",
  modelAciklama:
    "Bei einem lokalen Modell verlässt nichts diesen Computer. Codex und Gemini sind nicht wählbar, weil sie nicht ohne Werkzeuge gefragt werden können.",
  yerelYok: "Ein lokales Modell, das du in den Einstellungen einschaltest, erscheint auch hier.",
  claude: "Claude Haiku",
  not: "Er warnt nur: Er erlaubt nichts und stoppt keinen Befehl. Das Modell erhält die letzten Nachrichten und die Werkzeugaufrufe; Geheimnisse werden verborgen, Ausgaben der Werkzeuge nicht gesendet.",
  sinir: "Claude wird höchstens 200-mal am Tag gefragt.",
  politika: "Die Richtlinie schaltet den Beobachter aus.",
  degismedi: "Der Beobachter wurde nicht geändert",
  okunamadi: "Der Beobachter konnte nicht gelesen werden",
  sorun: {
    no_model: "Wähle zuerst ein Modell.",
    model_not_allowed:
      "Dieses Modell ist nicht eingeschaltet oder sein Anbieter ist nicht erlaubt.",
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
  },
  uyari: {
    baslik: "Beobachter mit Claude einschalten?",
    ne: "Während Agenten arbeiten, sieht Claude Haiku ihnen zu und warnt dich.",
    risk: "Werkzeugaufrufe und die letzten Nachrichten werden an ein eigenes Modell gesendet. Das gilt auch für Chats mit Codex und Gemini; die Nutzung zählt zu deinem Claude-Konto.",
    koruma: "Schutz",
    korumalar: [
      "Der Text wird zuerst nach Geheimnissen durchsucht.",
      "Ausgaben der Werkzeuge werden nicht gesendet; langer Text in den Aufrufen wird gekürzt.",
      "Der Beobachter kann nichts erlauben und nichts stoppen.",
    ],
    vazgec: "Abbrechen",
    ac: "Trotzdem einschalten",
    kapat: "Schließen",
  },
  kart: "Warnung des Beobachters",
  kartNotu: (model) => `${model} · nur eine Warnung, die Arbeit wurde nicht gestoppt`,
  bakamadi: {
    no_answer:
      "Der Beobachter konnte sich diese Arbeit nicht ansehen: Das Modell gab keine lesbare Antwort.",
    day_limit:
      "Der Beobachter konnte sich diese Arbeit nicht ansehen: Die 200 Abfragen an Claude für heute sind aufgebraucht.",
    model_gone:
      "Der Beobachter konnte sich diese Arbeit nicht ansehen: Das gewählte lokale Modell ist nicht mehr eingeschaltet.",
  },
};
