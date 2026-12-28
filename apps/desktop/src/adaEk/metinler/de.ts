import type { EkMetinleri } from "./tr";

export const de: EkMetinleri = {
  hazir: "Fertige Befehle",
  komutlar: {
    goruntu: "Bildschirmfoto aufnehmen",
    masaustu: "Desktop anzeigen",
    indirilenler: "Downloads öffnen",
    belgeler: "Dokumente öffnen",
    sessiz: "Ton ausschalten",
    duraklat: "Musik anhalten",
    kilitle: "Computer sperren",
  },
  ipucu: "Schreiben oder auf Englisch sagen geht auch: “volume to 30”, “open Paint”.",
  olmadi: "Das ging nicht.",
  pano: "Zwischenablage-Verlauf",
  panoBos: "Du hast noch nichts kopiert.",
  maskeli: "•••• verborgen",
  kopyala: "Erneut kopieren",
  unut: "Aus der Liste nehmen",
  hepsiniUnut: "Verlauf leeren",
  yapilacaklar: "Aufgabenliste",
  listeBos: "Deine Liste ist leer.",
  yeniSatir: "Neue Aufgabe",
  ekle: "Hinzufügen",
  sil: "Löschen",
  listeDolu: "Die Liste fasst höchstens 50 Einträge. Lösche zuerst einen.",
  gizli: "Text verborgen",
  ayar: {
    grup: "Mehr auf der Insel",
    bildirimler: "Benachrichtigungen anderer Apps",
    bildirimlerAciklama:
      "Hat eine ausgewählte App eine Benachrichtigung, erscheint sie auf der Insel.",
    programYok:
      "Gerade hat keine App eine Benachrichtigung. Sobald eine kommt, erscheint sie hier.",
    izinYok:
      "Windows erlaubt das Lesen von Benachrichtigungen nicht. Du kannst es in den Windows-Einstellungen unter Datenschutz, Benachrichtigungen erlauben.",
    yenile: "Aktualisieren",
    metniGizle: "Text der Benachrichtigung verbergen",
    metniGizleAciklama:
      "Die Insel zeigt nur den Namen der App und die Anzahl. Anmeldecodes bleiben auch dann verborgen, wenn dies aus ist.",
    pano: "Zwischenablage-Verlauf",
    panoAciklama: "Kopiere zuletzt Kopiertes auf der Insel erneut.",
    yapilacaklar: "Aufgabenliste",
    yapilacaklarAciklama: "Deine kurze Liste steht auf der Insel und verlässt diesen Computer nie.",
    uyari: {
      panoBaslik: "Zwischenablage-Verlauf einschalten?",
      panoNe:
        "Was du kopierst, auch Passwörter, kann im Verlauf bleiben, solange Phoenix offen ist.",
      bildirimBaslik: "Benachrichtigungen auf der Insel zeigen?",
      bildirimNe: "Phoenix liest die Windows-Benachrichtigungen der Apps, die du auswählst.",
      ac: "Einschalten",
      panoKoruma: [
        "Als privat markierte Kopien werden ausgelassen",
        "Text, der wie ein Schlüssel aussieht, wird nicht behalten und erscheint verborgen",
        "Der Verlauf wird nie in eine Datei geschrieben und verschwindet, wenn Phoenix schließt",
      ],
      bildirimKoruma: [
        "Nur die Apps, die du auswählst",
        "Benachrichtigungen werden nicht gespeichert und nicht an Agenten gegeben",
        "Der Text ist anfangs verborgen",
      ],
    },
  },
  sonKopya: (sayi) => (sayi === 1 ? "letzte Kopie" : `letzte ${sayi} Kopien`),
  bittiSayisi: (biten, hepsi) => `${biten} von ${hepsi} erledigt`,
  eklendi: (metin) => `Zur Liste hinzugefügt: ${metin}`,
  yeniBildirim: (program, sayi) =>
    `${program} · ${sayi} neue ${sayi === 1 ? "Benachrichtigung" : "Benachrichtigungen"}`,
};
