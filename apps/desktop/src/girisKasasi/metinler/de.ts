import type { KasaMetinleri } from "./tr";

export const de: KasaMetinleri = {
  baslik: "Tresor zum automatischen Ausfüllen",
  aciklama:
    "Der Agent füllt Anmeldeformulare in seinem eigenen Browser aus, wenn du zustimmst. Benutzernamen und Passwort sieht er nicht.",
  tarayiciKapali: "Der Agenten-Browser ist aus. Der Tresor funktioniert nur, wenn er an ist.",
  kayitlar: "Einträge",
  kayitYok: "Noch keine Einträge.",
  kapaliyken: "Bei ausgeschaltetem Tresor kannst du keinen Eintrag hinzufügen.",
  kayitEkle: "Eintrag hinzufügen",
  ad: "Name des Eintrags",
  adNotu: "Der Agent sieht diesen Namen.",
  site: "Website",
  kullanici: "Benutzername",
  parola: "Passwort",
  kullaniciAdi: "Benutzername",
  parolasi: "Passwort",
  kaydet: "Speichern",
  vazgec: "Abbrechen",
  kaldir: "Entfernen",
  yerelNot:
    "Eine Website auf diesem Computer kann der Agent selbst geschrieben haben. Verwende dort kein Passwort, das du auch anderswo nutzt.",
  sonDoldurmalar: "Zuletzt ausgefüllt",
  yersiz: "unbekannte Adresse",
  korumalar: "Schutz",
  okunamadi: "Der Tresor konnte nicht gelesen werden",
  degismedi: "Der Tresor wurde nicht geändert",
  kaydiKaldir: (ad: string) => `${ad}: entfernen`,
  silme: {
    baslik: "Eintrag entfernen",
    metin: (ad: string) =>
      `Benutzername und Passwort von ${ad} werden von diesem Computer gelöscht. Das lässt sich nicht rückgängig machen.`,
  },
  sonuclar: {
    filled: "ausgefüllt, du hast zugestimmt",
    no_login: "nicht ausgefüllt: kein Eintrag für diese Website",
    sent_elsewhere: "nicht ausgefüllt: das Formular geht an eine andere Website",
  },
  koruma: [
    {
      ad: "Die Werte liegen im Passwortspeicher dieses Computers",
      aciklama: "Sie werden nicht in Phoenix' eigene Dateien oder Sicherungen geschrieben.",
    },
    {
      ad: "Der Agent sieht die Werte nicht",
      aciklama: "Sie werden im Seitentext, im Chatverlauf und in Bildschirmfotos verborgen.",
    },
    {
      ad: "Du wirst jedes Mal gefragt",
      aciklama: "Deine Zustimmung gilt nur für dieses eine Mal.",
    },
    {
      ad: "Nie auf einer anderen Website",
      aciklama:
        "Es wird nichts ausgefüllt, wenn die Seite oder die Zieladresse des Formulars nicht die gespeicherte Website ist.",
    },
  ],
  uyari: {
    baslik: "Tresor zum automatischen Ausfüllen einschalten",
    risk: "Der Agent sieht die Werte nicht, aber die ausgefüllte Website erhält sie. Ein falsch geschriebener Name gibt dein Passwort an jene Website.",
    ac: "Einschalten",
  },
  redler: {
    off: "Schalte zuerst den Tresor ein.",
    bad_name: "Gib dem Eintrag einen Namen mit höchstens 60 Zeichen.",
    same_name: "Für diese Website gibt es schon einen Eintrag mit diesem Namen.",
    bad_place: "Gib eine Website ein, zum Beispiel beispiel.de oder localhost:5173.",
    no_value: "Gib einen Benutzernamen oder ein Passwort ein.",
    bad_value: "Dieser Wert ist zu lang oder enthält ein Zeichen, das in kein Formular passt.",
    too_many: "Der Tresor ist voll. Entferne zuerst einen Eintrag.",
    vault_failed:
      "Der Passwortspeicher dieses Computers hat nicht geantwortet. Versuche es noch einmal.",
  },
  kart: {
    kayit: "Eintrag",
    sayfa: "Seite",
    gonderim: "Gesendet an",
    alanlar: "Felder",
    eslesiyor: "stimmt überein",
    sayfaninKendisi: "die Seite sendet es selbst",
    not: "Der Agent sieht die Werte nicht. Das Formular wird nur ausgefüllt, nicht gesendet.",
  },
};
