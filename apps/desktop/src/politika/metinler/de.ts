import type { PolitikaMetinleri } from "./tr";

export const de: PolitikaMetinleri = {
  etkin: "Eine Richtliniendatei ist aktiv",
  etkinAciklama:
    "Gesperrte Einstellungen lassen sich weder im Fenster noch durch Agenten oder vom Telefon lockern.",
  okunamadi: "Die Richtliniendatei konnte nicht gelesen werden",
  okunamadiAciklama:
    "Phoenix startete mit den strengsten Vorgaben. Diese Einstellungen bleiben gesperrt, bis die Datei stimmt.",
  yenidenOku: "Erneut lesen",
  satir: (sayi) => `Zeile ${sayi}`,
  sorunlar: {
    place_unknown: "das System nannte den Ort der Datei nicht",
    not_a_file: "hier liegt ein Ordner oder eine Verknüpfung, keine Datei",
    too_large: "die Datei ist zu groß",
    unreadable: "das System ließ das Lesen der Datei nicht zu",
    not_text: "die Datei ist kein UTF-8-Text",
    syntax: "das JSON ist fehlerhaft geschrieben",
    version_unknown: "die Versionsnummer fehlt oder ist unbekannt",
    key_unknown: "ein unbekannter Schlüssel",
    key_repeated: "derselbe Schlüssel steht zweimal da",
    value_unknown: "ein unbekannter Wert",
  },

  enSiki: "Die strengste Vorgabe.",
  enYuksekMod: (ad) => `Die Richtlinie geht höchstens bis „${ad}“.`,
  enCok: (ad) => `Die Richtlinie erlaubt höchstens „${ad}“.`,
  izinVermez: (ad) => `Die Richtlinie erlaubt „${ad}“ nicht.`,
  yalnizBunlar: "Die Richtlinie erlaubt nur diese Anbieter.",
  hicbiri: "Die Richtlinie erlaubt keinen Anbieter.",
  kapatir: {
    mcp: "Die Richtlinie schaltet MCP-Server ab.",
    tasima: "Die Richtlinie lässt keinen anderen Agenten einen Chat fortsetzen.",
    vault: "Die Richtlinie verschließt den Vault vor Agenten.",
    kayit: "Die Richtlinie schaltet das Merken von Erlaubnissen ab.",
    yerel: "Die Richtlinie erlaubt keine lokalen Modelle.",
    uzak: "Die Richtlinie schaltet den Fernzugriff ab.",
    tetikleyici: "Die Richtlinie schaltet Auslöser ab.",
    rutin: "Die Richtlinie schaltet Routinen ab.",
    eklenti: "Die Richtlinie schaltet Erweiterungen ab.",
    bilgisayar: "Die Richtlinie schaltet das Benutzen des Computers ab.",
  },
  izinVerir: "Die Richtlinie erlaubt es.",
  izinVerirMcp: "Die Richtlinie erlaubt sie; nur bestätigte Server laufen.",

  izinliSaglayicilar: "Erlaubte Anbieter",
  yuzeyler: "Was die Richtlinie umfasst",
  uzakErisim: "Fernzugriff",
  rutinler: "Routinen",
  sohbetTasima: "Mit einem anderen Agenten fortfahren",
  vaultAjanlara: "Vault für Agenten öffnen",
  not: "Nur wer die Datei bearbeitet, kann die Richtlinie ändern. Phoenix schreibt nicht hinein und lehnt Aufrufe von Agenten ab, die sie nennen.",

  ajanDurumu: "von der Richtlinie nicht erlaubt",
  ajanBaslik: (urun) => `${urun} ist nicht nutzbar`,
  ajanAciklama: "Die Richtliniendatei dieses Computers erlaubt diesen Anbieter nicht.",
  reddedildi: "Die Richtliniendatei dieses Computers erlaubt das nicht.",

  denetim: {
    yok: "Es gibt keine Richtliniendatei",
    yokAyrinti: "nur du bestimmst die Einstellungen",
    etkinAyrinti: "sie begrenzt, wie weit die Einstellungen gehen",
    bozukAyrinti: "die strengsten Vorgaben gelten",
    korunuyor: "Dieses Konto kann die Richtliniendatei nicht ändern",
    korunmuyor: "Dieses Konto kann die Richtliniendatei ändern",
    korunmuyorAyrinti:
      "auch Agenten laufen mit diesem Konto; einen versteckten Pfad sieht Phoenix nicht, wirklich schützt die Datei nur die Berechtigung des Betriebssystems",
    bakilamadi: "Die Berechtigung der Richtliniendatei konnte nicht geprüft werden",
  },
};
