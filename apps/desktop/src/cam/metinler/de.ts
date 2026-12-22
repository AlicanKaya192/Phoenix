import type { CamMetinleri } from "./tr";

export const de: CamMetinleri = {
  grup: "Hintergrund und Glas",
  anahtar: "Hintergrundbild und Glas",
  anahtarAciklama:
    "Legt ein Bild hinter das Fenster; Chat und Seitenleiste werden zu Milchglas. Standardmäßig aus.",
  saydamlikAzaltilmis:
    "Das Glas wird gerade nicht angewendet, weil dein System Transparenz reduziert.",
  onizleme: "Vorschau",
  ornek: {
    oturumlar: "Sitzungen",
    seciliOturum: "Zurück-Taste in der Lektion",
    ikinciOturum: "Live-Schema: SQL-Lektionen",
    ucuncuOturum: "Entwurf für CHANGELOG 2.1.1",
    anaMetin: "So sieht der Haupttext auf dem Glas aus",
    ikincilMetin: "Nebentext: Uhrzeiten, Hinweise und Statuszeilen",
    opak: "Code, Änderungen und Freigaben bleiben deckend",
    yaz: "Nachricht an Phoenix",
  },
  okunurluk: "Lesbarkeit",
  okunurlukNotu: "an der schwierigsten Stelle des gewählten Bildes",
  anaMetin: "Haupttext",
  ikincilMetin: "Nebentext",
  esik: (oran: string) =>
    `Mindestens ${oran} ist nötig (WCAG AA); danach wird die geringste Deckung berechnet.`,
  gorsel: "Bild",
  gorselNotu: "von deinem Computer; wird nicht ins Internet gesendet",
  manzaralar: { "kor-vadisi": "Gluttal", "ogle-yaylasi": "Mittagswiese" },
  dosyadanSec: "Datei auswählen",
  bulunamadi: (dosya: string) => `${dosya} nicht gefunden`,
  acilamadi: (dosya: string) => `${dosya} lässt sich nicht öffnen`,
  ortuCekildi: {
    karsit: "Dieses Bild hat sehr helle und sehr dunkle Stellen.",
    diger: "Dieses Bild braucht eine höhere Deckung.",
    sonuc: (taban: string) =>
      `Unter ${taban} Deckung ist der Nebentext nicht mehr lesbar; die geringste Deckung wurde angehoben und die Deckung darauf gesetzt.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "Die gewählte Datei ist nicht mehr da.", aciklama: "" },
    unreadable: {
      baslik: "Das Bild lässt sich nicht öffnen.",
      aciklama: "Die Datei ist beschädigt oder nicht lesbar.",
    },
    too_large: {
      baslik: "Das Bild ist zu groß.",
      aciklama: "Erlaubt sind höchstens 20 MB und 64 Megapixel.",
    },
    unsupported: {
      baslik: "Diese Datei lässt sich nicht verwenden.",
      aciklama: "Nur PNG-, JPEG- und WebP-Bilder lassen sich öffnen.",
    },
    failed: {
      baslik: "Das Bild konnte nicht geladen werden.",
      aciklama: "Phoenix kam nicht an die Datei heran.",
    },
  },
  hazirDonuldu: "Stattdessen wird ein mitgeliefertes Bild gezeigt.",
  yenidenSec: "Neu auswählen",
  ortu: "Deckung",
  ortuNotu: "ein niedriger Wert zeigt mehr vom Bild",
  taban: (yuzde: string) => `mindestens ${yuzde}`,
  bulaniklik: "Unschärfe",
  camNerede: "Wo das Glas ist",
  yer: { hepsi: "Chat und Seitenleiste", kenar: "Nur Seitenleiste" },
  dip: "Code, Änderungen, Freigaben und das Eingabefeld bleiben immer deckend. Die geringste Deckung wird aus der hellsten und der dunkelsten Stelle des gewählten Bildes berechnet; darunter geht es nicht.",
};
