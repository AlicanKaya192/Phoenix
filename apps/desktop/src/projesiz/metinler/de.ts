import type { ProjesizMetinleri } from "./tr";

export const de: ProjesizMetinleri = {
  projesiz: "Ohne Projekt",
  projesizOturum: "Sitzung ohne Projekt",
  geciciKlasor: "temporärer Ordner",
  aciklama: "Für Aufgaben ohne Projekt; der Agent beginnt in einem leeren temporären Ordner.",
  basla: "Ohne Projekt beginnen",
  yer: "Ort der Sitzung",
  yeniSohbet: "Neuer Chat",
  acilis: "Worüber sprechen wir?",
  acilisNotu:
    "Der Agent fasst Dateien nur im temporären Ordner dieses Chats an. Befehle können darüber hinausreichen, deshalb wirst du bei jedem gefragt.",
  hazirlaniyor: "Temporärer Ordner wird vorbereitet…",
  hazirlanamadi: "Der temporäre Ordner konnte nicht angelegt werden.",
  yenidenDene: "Erneut versuchen",
  sinir: "Die Dateiwerkzeuge des Agenten lesen und schreiben nur in diesem temporären Ordner.",
  kabuk:
    "Shell-Befehle können den Ordner verlassen; Phoenix kann das nicht verhindern und fragt dich deshalb bei jedem Befehl.",
  silinmez: "Phoenix löscht diesen Ordner nicht.",
  disariOkur: (ajan) =>
    `${ajan} ändert Dateien nur im temporären Ordner dieses Chats; andere Dateien auf deinem Computer kann es ungefragt lesen.`,
  ajanOlmaz: (ajan) =>
    `${ajan} ist ohne Projekt nicht nutzbar: Der Agent eines Plugins lässt sich nicht in diesem Ordner halten.`,
  dosyaEkle: "Datei hinzufügen",
  kopyalandi: (adlar) => `In den Ordner der Sitzung kopiert: ${adlar}`,
  sirDosyasi: (ad) =>
    `${ad} wurde nicht kopiert: Dateien mit diesem Namen enthalten Schlüssel oder Passwörter.`,
  kopyalanamadi: (ad) => `${ad} konnte nicht kopiert werden.`,
  eklenemedi: "Die Datei konnte nicht hinzugefügt werden.",
  okumaEngellendi: "Lesen verhindert: außerhalb des temporären Ordners",
  yazmaEngellendi: "Schreiben verhindert: außerhalb des temporären Ordners",
  engelAciklama:
    "Eine Sitzung ohne Projekt darf nur Dateien in ihrem temporären Ordner nutzen. Du kannst die Datei zur Sitzung hinzufügen oder im Projekt eine neue Sitzung öffnen.",
  onerilenler: "Vorgeschlagene Sitzungen",
  yerelGecmis: "aus dem lokalen Verlauf",
  neden: {
    message_waiting: "Deine Nachricht hat den Agenten nicht erreicht",
    unfinished: "Der Durchgang wurde unterbrochen",
    failed: "Der letzte Durchgang endete mit einem Fehler",
  },
  surdur: "Fortsetzen",
  surdurAdi: (baslik) => `Fortsetzen: ${baslik}`,
  yalnizYerel:
    "Vorschläge stammen nur aus dem Sitzungsverlauf auf diesem Computer; nichts wird gesendet.",
};
