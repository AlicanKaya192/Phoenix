import type { HakkindaMetinleri } from "./tr";

export const de: HakkindaMetinleri = {
  ne: "Führt Claude, Codex und Gemini mit deinem eigenen Konto in einem Fenster aus.",
  kopyala: "Versionsangaben kopieren",
  kopyalandi: "Kopiert",
  kopyalanamadi: "Konnte nicht kopiert werden",
  giden: "Was ins Internet geht",
  gidenler: {
    phoenix: {
      ad: "Phoenix selbst",
      aciklama:
        "Sendet keine Nutzungsdaten und keine Absturzberichte. Es gibt keinen Phoenix-Server, der deine Daten sammelt.",
    },
    surum: {
      ad: "Suche nach Updates",
      aciklama:
        "Fragt github.com, ob es eine neue Version gibt, und sendet nichts über dich. Lässt sich auf dieser Seite abschalten.",
    },
    ajan: {
      ad: "Was du einem Agenten schreibst",
      aciklama:
        "Deine Nachricht, angehängte Dateien und was der Agent liest, gehen an den Dienst des gewählten Agenten: Anthropic bei Claude, OpenAI bei Codex, Google bei Gemini. Mit einem Modell auf diesem Computer verlässt nichts davon das Gerät.",
    },
    ses: {
      ad: "Deine Stimme",
      aciklama:
        "Wird auf diesem Computer in Text umgewandelt; es wird keine Aufnahme behalten. Der Text geht wie eine getippte Nachricht an den Agenten.",
    },
    hava: {
      ad: "Wetter",
      aciklama:
        "Fragst du laut danach, gehen Name und Lage der Stadt und der Tag an open-meteo.com.",
    },
    model: {
      ad: "Sprachmodelle",
      aciklama:
        "Kommen von huggingface.co, wenn du sie herunterlädst. Danach arbeiten sie ohne Internet.",
    },
    beceri: {
      ad: "Skill-Suche",
      aciklama: "Suchst du auf GitHub nach Skills, gehen deine Suchworte an github.com.",
    },
    telegram: {
      ad: "Telegram",
      aciklama:
        "Verbindest du es, läuft der Austausch mit deinem Bot über Telegram. Anfangs ist es ausgeschaltet.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "Schaltest du es ein, zeigt dein Profil, dass du Phoenix nutzt und wie viele Agenten arbeiten. Projektnamen und Nachrichten werden nicht gesendet.",
    },
    telefon: {
      ad: "Dein Telefon",
      aciklama:
        "Verbindet sich im selben Netzwerk direkt mit diesem Computer, ohne Server dazwischen.",
    },
  },
  parcalar: "Sprache und Wetter",
  parcalarNot:
    "Die Modelle für Hören und Sprechen liegen dem größeren Installationsprogramm bei; beim kleineren werden sie auf deinen Wunsch geladen.",
  whisper: "Wandelt deine Sprache in Text um.",
  supertonic:
    "Die Stimme von Phoenix. Sie wird von KI erzeugt und darf nicht als die einer echten Person ausgegeben werden.",
  ema: "Die türkische Frauenstimme. Sie wurde von KI entworfen und gehört keiner echten Person.",
  hava_verisi: "Wetterdaten.",
  sayfasi: (ad) => `Seite von ${ad} öffnen`,
  lisanslar: "Lizenzen",
  kaynakAciklama: "Öffnet die GitHub-Seite von Phoenix.",
  paketAciklama: (sayi) => `Die ${sayi} enthaltenen Pakete und Code aus anderen Projekten.`,
  paketler: (sayi) => `Pakete (${sayi})`,
  alinan: "Code von anderen",
  ara: "Pakete oder Lizenzen suchen",
  paketYok: "Kein Paket mit diesem Namen.",
  kapat: "Schließen",
};
