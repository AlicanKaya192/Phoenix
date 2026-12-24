import type { AdaMetinleri } from "./tr";

export const de: AdaMetinleri = {
  calisiyor: (kim) => `${kim} arbeitet`,
  dusunuyor: (kim) => `${kim} denkt nach`,
  bilgisayarda: (kim) => `${kim} benutzt den Computer`,
  izinIstiyor: (kim) => `${kim} bittet um Erlaubnis`,
  cevapBekliyor: (kim) => `${kim} wartet auf deine Antwort`,
  durdu: (kim) => `${kim} hat angehalten`,
  bitti: "Fertig",
  bosta: "Phoenix",
  calisanYok: "Kein Agent arbeitet",
  nedenler: {
    tur: "Der Durchgang endete mit einem Fehler",
    kapandi: "Der Agent wurde unerwartet beendet",
  },
  aracKullandi: (sayi) => (sayi === 1 ? "1 Werkzeug benutzt" : `${sayi} Werkzeuge benutzt`),
  baskaBekleyen: (sayi) =>
    sayi === 1 ? "1 weitere Anfrage wartet" : `${sayi} weitere Anfragen warten`,
  izinTuru: (arac) =>
    arac === null ? "Erlaubnis, einen Befehl auszuführen" : `Erlaubnis, ${arac} zu benutzen`,
  reddet: "Ablehnen",
  sohbetteAc: "Im Chat öffnen",
  phoenixiAc: "Phoenix öffnen",
  sesleYanitla: "Ich höre zu: Sag „yes“ oder „no“.",
  basiliTut: "Gedrückt halten: erlauben",
  yikici: "Dieser Befehl kann Daten löschen.",
  uzunKomut: "Der Befehl passt nicht hierher. Sieh ihn dir im Chat ganz an.",
  komutGizli: "Der Befehl ist auf der Insel verborgen. Erlaube ihn im Chat.",

  ayar: {
    grup: "Inselfenster",
    goster: "Insel anzeigen",
    gosterAciklama: "Am oberen Bildschirmrand, während Phoenix im Hintergrund ist.",
    neZaman: "Wann sie erscheint",
    zamanlar: {
      olay: "Nur bei Ereignissen",
      calisirken: "Während ein Agent arbeitet",
      her: "Immer",
    },
    ekran: "Auf welchem Bildschirm",
    ekranlar: { ana: "Hauptbildschirm", fare: "Bildschirm mit dem Mauszeiger" },
    uzerineGelince: "Beim Darüberfahren öffnen",
    uzerineGelinceAciklama: "Wird größer, wenn der Mauszeiger darauf liegt.",
    onay: "Erlaubnis auf der Insel geben",
    onayAciklama:
      "Die Taste wird nach 1 Sekunde aktiv und muss gehalten werden; ein versehentlicher Klick zählt nicht.",
    paylasim: "Bei Bildschirmfreigabe und Aufnahme verbergen",
    paylasimAciklama: "In Streams und geteilten Bildschirmen ist die Insel nicht zu sehen.",
    komut: "Befehl auf der Insel anzeigen",
    komutAciklama: "Wenn aus, erscheinen nur der Name des Agenten und die Art der Erlaubnis.",
    tamEkran: "Über Vollbild-Apps verbergen",
    tamEkranAciklama: "Über Spielen und Filmen erscheint sie nicht.",
    karakterGrubu: "Figur",
    karakter: "Bewegung der Figur",
    karakterAciklama:
      "Der Schopf wiegt sich, das Auge folgt dem Zeiger, ein Hüpfer bei einer Anfrage.",
    karakterler: { kapali: "Aus", sakin: "Ruhig", canli: "Lebhaft" },
  },
};
