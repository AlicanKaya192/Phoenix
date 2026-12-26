import type { WebSayfasiMetinleri } from "./tr";

export const de: WebSayfasiMetinleri = {
  baslik: "Phoenix im Browser öffnen",
  ayar: "Einen Browser-Tab zulassen",
  aciklama:
    "Du nutzt Phoenix in einem Tab des Browsers auf diesem Computer. Phoenix selbst muss geöffnet bleiben.",
  adres: "Neuer Tab",
  adresAciklama: (adres) => `Öffnet sich unter ${adres}. Hinein kommt man nur über diese Taste.`,
  portYok: "Kein freier Port gefunden. Schalte es aus und wieder ein.",
  ac: "Im Browser öffnen",
  karar: "Ein Tab darf genehmigen und Einstellungen ändern",
  kararAciklama:
    "Solange dies aus ist, beantwortest du Genehmigungen und änderst Einstellungen nur im Phoenix-Fenster. Schaltest du es ein, kann jeder, der am Tab sitzt, in deinem Namen genehmigen.",
  sekmeler: (sayi) => (sayi === 1 ? "1 Tab zugelassen" : `${sayi} Tabs zugelassen`),
  sekmelerAciklama:
    "Ein abgemeldeter Tab schließt seine Chats; zum Zurückkehren öffnest du ihn neu.",
  cikar: "Alle abmelden",
  uyari: {
    baslik: "Einen Browser-Tab zulassen",
    ne: "Der Tab, den du öffnest, liest deine Chats, schreibt Nachrichten und startet neue Chats.",
    risk: "Solange du den Tab offen lässt, kann jeder, der sich an den Computer setzt, deine Chats sehen.",
    koruma: "Schutz",
    korumalar: [
      "Nur 127.0.0.1; kein anderes Gerät im Netzwerk kann sich verbinden",
      "Ein Tab kommt mit einer Adresse hinein, die einmal und eine Minute lang gilt",
      "Andere Webseiten und Programme kommen nicht hinein",
      "Genehmigungen und Einstellungen bleiben im Phoenix-Fenster, solange du sie nicht auch öffnest",
    ],
    vazgec: "Abbrechen",
    ac: "Einschalten",
    kapat: "Schließen",
  },
  okunamadi: "Die Browser-Einstellung konnte nicht gelesen werden",
  degismedi: "Die Browser-Einstellung wurde nicht geändert",
  acilamadi: "Der Tab konnte nicht geöffnet werden",
  sorun: {
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
    not_open: "Die Seite ist gerade geschlossen. Schalte es aus und wieder ein.",
    no_files: "Die Dateien der Seite wurden nicht gefunden. Starte Phoenix neu.",
  },
  politika: "Die Richtlinie schaltet den Browser-Tab aus.",
  denetimKarar: "ein Tab kann genehmigen",
  sekme: {
    penceredeCevapla: "Im Phoenix-Fenster beantworten",
    pencerede: "Das geht im Phoenix-Fenster.",
    yetki: (yol) =>
      `Dieser Tab liest und schreibt Chats. Um Genehmigungen und Einstellungen auch hier zu nutzen, erlaube es im Phoenix-Fenster unter ${yol}.`,
    kabuk: "Was ein Fenster auf dem Computer öffnet, geht im Browser nicht.",
    kapat: "Schließen",
    disarida: "Dieser Tab ist nicht zugelassen",
    disaridaAciklama: (yol) =>
      `Geh im Phoenix-Fenster zu ${yol} und klicke auf „Im Browser öffnen“. Die Adresse gilt einmal; beim Neuladen bleibt der Tab zugelassen.`,
    kopuk: "Phoenix ist nicht erreichbar",
    kopukAciklama:
      "Vielleicht ist Phoenix geschlossen oder der Browser-Zugang ausgeschaltet. Öffne Phoenix und von dort diesen Tab neu.",
  },
};
