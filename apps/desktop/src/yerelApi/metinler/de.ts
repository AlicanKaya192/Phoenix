import type { YerelApiMetinleri } from "./tr";

export const de: YerelApiMetinleri = {
  baslik: "Lokale API",
  ayar: "Skripte auf diesem Computer dürfen Phoenix fragen",
  aciklama:
    "Ein eigenes Skript liest deine Chats oder hört mit, was passiert. Es kann keinen Chat starten, keine Nachricht schreiben und nichts genehmigen.",
  adres: "Adresse",
  adresAciklama: "Nur von diesem Computer aus erreichbar.",
  portYok: "Kein freier Port gefunden. Schalte sie aus und wieder ein.",
  anahtarlar: {
    read: {
      ad: "Leseschlüssel",
      aciklama: "Liest die Liste der Chats, ihren Stand und das Geschriebene.",
    },
    notify: {
      ad: "Benachrichtigungsschlüssel",
      aciklama: "Hört nur, dass etwas passiert ist; Geschriebenes sieht er nicht.",
    },
  },
  yok: "nicht erstellt",
  olustur: "Erstellen",
  yenile: "Erneuern",
  yenileIpucu: "Erstellt einen neuen Schlüssel; der alte gilt sofort nicht mehr.",
  kaldir: "Entfernen",
  kopyala: "Kopieren",
  kopyalandi: "Kopiert",
  kasa: "Die Schlüssel liegen im Schlüsselbund des Betriebssystems.",
  nasil: (baslik) => `Das Skript sendet den Schlüssel im Header ${baslik}. Es kann fragen nach:`,
  sorular: {
    status: "wie viele Agenten arbeiten und wie viele auf dich warten",
    sessions: "den Chats und ihrem Stand",
    messages: "dem Geschriebenen in einem Chat",
    events: "dem, was live passiert (mit dem Benachrichtigungsschlüssel)",
  },
  sohbetYeri: "Chat",
  uyari: {
    baslik: "Lokale API einschalten",
    ne: "Jedes Programm, das einen Schlüssel kennt, kann Phoenix fragen, solange es auf diesem Computer läuft.",
    risk: "Ein Programm mit dem Leseschlüssel kann alle deine Chats lesen. Gib ihn nur deinen eigenen Skripten.",
    koruma: "Schutz",
    korumalar: [
      "Nur 127.0.0.1; kein anderes Gerät im Netzwerk kann sich verbinden",
      "Webseiten werden abgewiesen, auch wenn sie einen Schlüssel kennen",
      "Getrennte Schlüssel zum Lesen und für Benachrichtigungen; beide gibt es erst, wenn du sie erstellst",
      "Kein Schlüssel kann Arbeit starten oder etwas genehmigen",
    ],
    vazgec: "Abbrechen",
    ac: "Einschalten",
    kapat: "Schließen",
  },
  okunamadi: "Die lokale API konnte nicht gelesen werden",
  degismedi: "Die lokale API wurde nicht geändert",
  sorun: {
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
    vault_failed: "Der Schlüsselbund des Betriebssystems hat nicht geantwortet.",
    key_missing: "Diesen Schlüssel gibt es nicht mehr. Erstelle ihn neu.",
  },
  politika: "Die Richtlinie schaltet die lokale API aus.",
  denetimOkur: "es gibt einen Leseschlüssel",
};
