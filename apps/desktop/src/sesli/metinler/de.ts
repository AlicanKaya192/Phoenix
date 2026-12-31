import type { SesliMetinleri } from "./tr";

export const de: SesliMetinleri = {
  dinliyor: "Ich höre zu",
  duydu: "Verstanden",
  gitmedi: "Konnte nicht fragen",
  konusuyor: "Ich sage die Antwort",
  sustur: "Ruhe",
  kapat: "Schließen",
  tasi: "Zum Verschieben ziehen",
  yaziyor: "Schreibt",
  secenekler: "Zur Wahl:",
  sormaz: {
    baslik: "Arbeitet in diesem Chat ohne Rückfrage",
    alt: "Du hast laut „alles erlauben“ gesagt. Was sich nicht rückgängig machen lässt, wird weiter gefragt.",
    geri: "Wieder fragen",
  },
  mikrofon: {
    kapat: "Mikrofon ausschalten",
    ac: "Mikrofon einschalten",
    kapandi: "Mikrofon aus",
    acildi: "Mikrofon an",
  },
  anlik: {
    ses: (yuzde) => `Lautstärke ${yuzde} %`,
    sessiz: "Stumm",
    play: "Musik läuft",
    pause: "Musik angehalten",
    next: "Nächster Titel",
    previous: "Vorheriger Titel",
    calanYok: "Es läuft nichts",
    parlaklik: (yuzde) => `Helligkeit ${yuzde} %`,
    pil: (yuzde, sarjda) => `Akku ${yuzde} %${sarjda ? ", am Netz" : ""}`,
    goruntu: "Das Bildschirmfoto liegt bei deinen Bildern",
    tamam: "Erledigt",
    aciliyor: (ad) => `${ad} wird geöffnet`,
  },
  ayar: {
    grup: "Mit Phoenix sprechen",
    dinle: "Auf „Phoenix“ hören",
    dinleAciklama:
      "Das Mikrofon bleibt an und wartet nur auf das Wort „Phoenix“. Was du sagst, wird auf diesem Computer zu Text und nicht gespeichert. Eine Erlaubnis kannst du auch sprechen; was Daten löscht, bestätigst du nur von Hand. Fragst du nach dem Wetter, gehen nur die Stadt und der Tag an open-meteo.com.",
    adaKapali: "Geht nicht, solange die Insel aus ist.",
    dinliyor: "Hört zu. Sag zum Beispiel „Phoenix, what time is it?“",
    hazirlaniyor: "Wird vorbereitet…",
    dinlemeDosyasi: (boyut: string) =>
      `Zuerst muss das Hörmodell geladen werden: ${boyut}, einmal, von huggingface.co.`,
    kart: "Mit der Grafikkarte zuhören",
    kartDosyasi: (boyut: string) =>
      `Deine Grafikkarte kann dich schneller und mit weniger Fehlern hören. Ihr Modell ist ${boyut} groß und wird einmal von huggingface.co geladen.`,
    sesDosyasi: (boyut: string) =>
      `Zuerst muss das Stimmmodell geladen werden: ${boyut}, einmal, von huggingface.co. Bis dahin stehen Antworten auf dem Bildschirm.`,
    indir: "Laden",
    durdur: "Stoppen",
    iniyor: (yuzde: number) => `Wird geladen: ${yuzde} %`,
    indirilemedi: {
      unreachable:
        "Konnte nicht geladen werden. Prüfe die Internetverbindung; es geht dort weiter, wo es aufgehört hat.",
      wrong: "Die Datei war nicht die erwartete und wurde gelöscht. Versuch es noch einmal.",
      not_kept:
        "Die Datei konnte nicht gespeichert werden. Prüfe, ob auf der Festplatte Platz ist.",
    },
    sagir: {
      no_microphone: "Kein Mikrofon gefunden. Sobald du eins anschließt, hört es von selbst zu.",
      not_allowed:
        "Windows erlaubt das Mikrofon nicht: Schalte es unter Einstellungen, Datenschutz und Sicherheit, Mikrofon ein.",
      no_model: "Das Hörmodell konnte nicht gelesen werden.",
      unsupported: "Geht auf diesem Computer noch nicht.",
      gone: "Das Zuhören hat aufgehört. Schalte es aus und wieder ein.",
    },
    dil: "Deine Sprache",
    dilAciklama:
      "Die Sprachdateien sind gemeinsam, du musst nichts weiter laden. Außer auf Türkisch und Englisch erledigt der Agent und nicht Phoenix Dinge wie Erinnerungen und das Wetter; das dauert etwas länger.",
    cinceSes: "Chinesische Stimme",
    cinceDosyasi: (boyut: string) =>
      `Um Antworten auf Chinesisch zu hören, muss eine eigene Stimmdatei geladen werden: ${boyut}, einmal, von huggingface.co. Bis dahin stehen Antworten auf dem Bildschirm. In dieser Sprache gibt es nur eine Frauenstimme.`,
    cevap: "Antworten",
    cevapAciklama:
      "So kommt die Antwort, wenn du sprichst. Ein so begonnener Chat wird ohne Nachfrage im Vault gespeichert, außer „Nie speichern“ ist gewählt.",
    sormadan: "Gesprochenes ohne Rückfrage erledigen",
    sormadanAciklama:
      "Programme öffnen, zeichnen, Dateien schreiben oder im Web suchen wartet auf keine Erlaubnis. Löschen, Senden, Herunterladen und Installieren wird weiter gefragt.",
    mikrofon: "Mikrofon",
    mikrofonAciklama:
      "Ist es aus, hört Phoenix dich gar nicht; alles andere läuft weiter. Die Mikrofontaste auf der Insel tut dasselbe.",
    mikrofonSimdiKapali: "Das Mikrofon ist aus. Phoenix hört dich nicht.",
    mikrofonTusu: "Tasten für das Mikrofon",
    mikrofonTusuAciklama: "Schaltet das Mikrofon aus und ein, egal in welchem Programm du bist.",
    mikrofonTuslari: {
      ctrl_shift: "Strg + Umschalt + F9",
      alt: "Alt + F9",
      ctrl_alt: "Strg + Alt + F9",
    },
    yollar: { sesli: "Gesprochen", yazi: "Text auf dem Bildschirm" },
    ses: "Phoenix’ Stimme",
    sesAciklama: "Die Stimme wird auf diesem Computer von einer KI erzeugt.",
    sesler: { F1: "Frau", M4: "Mann" },
    dene: "Anhören",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "Platz des Textes",
    yerAciklama:
      "Er beginnt in der Mitte des Bildschirms. Zieh ihn, wohin du willst, und er bleibt dort.",
    ortala: "In die Mitte",
  },
};
