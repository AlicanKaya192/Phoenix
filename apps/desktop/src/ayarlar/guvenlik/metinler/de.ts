import type { GuvenlikMetinleri } from "./tr";

function adet(sayi: number, tekil: string, cogul: string): string {
  return `${sayi} ${sayi === 1 ? tekil : cogul}`;
}

export const de: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "Für Agenten gesperrt",
    aciklama:
      "Das ist von Anfang an gesperrt. Auch wenn du etwas freigibst, fragt der Agent dich jedes Mal.",
    soru: "Für Agenten freigeben?",
    ac: "Freigeben",
    acikDurumu: "für Agenten frei",
    turler: {
      terminals: {
        ad: "Terminals",
        acarsa: "Der Agent kann dort Befehle ausführen, ohne dass deine Befehlsregeln greifen.",
      },
      file_explorer: {
        ad: "Datei-Explorer",
        acarsa:
          "Der Agent kann von dort jede Datei auf deinem Computer öffnen, verschieben und löschen.",
      },
      system_settings: {
        ad: "Systemeinstellungen",
        acarsa:
          "Der Agent kann Windows-Einstellungen, die Registrierung und den Task-Manager ändern und sehen, was Windows dich fragt.",
      },
      password_managers: {
        ad: "Passwort-Manager",
        acarsa: "Der Agent kann Passwörter lesen, die auf dem Bildschirm stehen.",
      },
      other_agents: {
        ad: "Andere KI-Apps",
        acarsa: "Der Agent kann einem Agenten dort an deiner Stelle Erlaubnis geben.",
      },
      phoenix: {
        ad: "Phoenix selbst",
        acarsa:
          "Der Agent kann seine eigenen Erlaubniskarten bestätigen und Einstellungen und Chatverläufe von Phoenix beschädigen.",
      },
      sign_in_files: {
        ad: "Anmeldedateien der Agenten",
        acarsa: "Der Agent kann die Anmeldedaten deiner Claude-, Codex- und Gemini-Konten lesen.",
      },
      password_fields: {
        ad: "Passwortfelder",
        acarsa:
          "Der Agent kann in Passwortfelder anderer Programme schreiben. Das Geschriebene steht im Chatverlauf.",
      },
      system_keys: {
        ad: "System-Tastenkürzel",
        acarsa:
          "Der Agent kann mit Alt+Tab oder Strg+Umschalt+Esc zu einem Programm wechseln, das du nicht erlaubt hast.",
      },
    },
  },
  yineDeSor: "Trotzdem fragen",
  sirDosyasi: "Bevor Dateien mit Schlüsseln und Passwörtern gelesen werden",
  sirDosyasiAciklama:
    "Dateien wie .env, .npmrc und *.pem. Ist dies aus, lesen Agenten sie ohne Rückfrage und ihr Inhalt geht an das Modell.",
  sesleZarar: "Bevor gelöscht, bezahlt oder gesendet wird, was du per Sprache verlangst",
  sesleZararAciklama:
    "Ist dies aus, wird auf diesem Computer ohne Rückfrage ausgeführt, was du per Sprache verlangst, auch wenn es sich nicht rückgängig machen lässt.",
  sesleArama: "Websuchen in einem gesprochenen Chat",
  sesleAramaAciklama:
    "Phoenix selbst fragt dabei nicht. Ist dies aus, fragt auch ein Hook nicht, den du im Programm des Agenten eingerichtet hast.",
  kayitliIzinler: "Gespeicherte Freigaben",
  kapaliGelir: "Gespeicherte Freigaben · standardmäßig aus",
  kaydetmeyeIzinVer: "Speichern von Regeln über die Berechtigungskarte erlauben",
  kaydetmeyeIzinVerAciklama: "Gespeicherte Regeln führen passende Befehle ohne Nachfrage aus.",
  kayitliIzin: (sayi) => adet(sayi, "gespeicherte Freigabe", "gespeicherte Freigaben"),
  ornekNotu: "Beispiel: bei eingeschaltetem Schalter",
  uygulanmiyor: "Schalter aus: gilt derzeit nicht",
  kalip: "Muster",
  arac: "Werkzeug",
  proje: "Projekt",
  sure: "Restzeit",
  kabuk: "Shell",
  saatKaldi: (saat) => `noch ${saat} Std.`,
  dakikaKaldi: (dakika) => `noch ${dakika} Min.`,
  kaldir: "Entfernen",
  izniKaldir: (kalip) => `Entfernen: ${kalip}`,
  kayitNotu:
    "Eine gespeicherte Freigabe gilt nur für ihr Projekt, ihr Werkzeug und ihr Eingabemuster und läuft ab. Zerstörerische Befehle und Verbotsregeln umgeht sie nie.",
  kayitlarOkunamadi: "Gespeicherte Freigaben konnten nicht gelesen werden",
  izinKaldirilamadi: "Freigabe konnte nicht entfernt werden",

  guvenlikDenetimi: "Sicherheitsprüfung",
  henuzDenetlenmedi: "Noch nicht geprüft",
  sonDenetim: (zaman) => `Letzte Prüfung: ${zaman}`,
  simdiDenetle: "Jetzt prüfen",
  denetlenemedi: "Prüfung nicht möglich",
  madde: (sayi) => adet(sayi, "Punkt", "Punkte"),
  uyari: (sayi) => adet(sayi, "Warnung", "Warnungen"),
  ayarGevsetildi: (sayi) => `${adet(sayi, "Einstellung", "Einstellungen")} gelockert`,
  yalnizBuBilgisayar: "Der Kern lauscht nur auf 127.0.0.1",
  baskalariErisebilir: "Der Kern lauscht auf einer Adresse, die andere Computer erreichen können",
  kayitSifreli: "Die Aufzeichnung ist verschlüsselt",
  kayitSifresiz: "Die Aufzeichnung ist nicht verschlüsselt",
  kayitBakilamadi: "Ob die Aufzeichnung verschlüsselt ist, konnte nicht geprüft werden",
  klasorKapali: "Der Ordner mit Regeln und Aufzeichnungen ist für Agenten gesperrt",
  klasorKapaliAyrinti: "Aufrufe, die den Ordner nennen, werden abgelehnt",
  klasorAcik: "Der Ordner mit Regeln und Aufzeichnungen ist für Agenten offen",
  acik: "ein",
  kapali: "aus",
  yeniKurulumdaki: "wie bei einer Neuinstallation",
  dahaSiki: "strenger als bei einer Neuinstallation",
  gevsetildi: "gelockert",
  baziIslemlerSorulmaz: "manche Aktionen laufen ohne Nachfrage",
  hicbirIslemSorulmaz: "bei keiner Aktion wird nachgefragt",
  gecerliIzin: (sayi) => adet(sayi, "gültige Freigabe", "gültige Freigaben"),
  uygulanmayanIzin: (sayi) => `${sayi} gespeichert, nicht angewendet`,
  yedekAnahtari: "Schlüssel der Sicherungen",
  anahtarAktarilmadi: "nie exportiert",
  anahtarAktarildi: (zaman) => `exportiert: ${zaman}`,
  ayaraGit: "Zur Einstellung",
  denetimNotu:
    "Die Prüfung liest nur; ihr Ergebnis bleibt auf diesem Bildschirm. Eine Einstellung gilt als gelockert, wenn sie seltener nachfragt als bei einer Neuinstallation.",

  tanilamaPaketi: "Diagnosepaket",
  tanilamaAciklama:
    "Erstellt eine Datei für eine Fehlermeldung. Sie wird nirgendwo hochgeladen; sieh sie vor dem Weitergeben durch.",
  paketiOlustur: "Paket erstellen",
  sonBirSaat:
    "Ereignisse der letzten Stunde · nur Art, Uhrzeit, Werkzeugname, Entscheidung und Fehlerkennzeichen",
  surumVeAyarlar: "Versionen und Überblick über die Einstellungen",
  paketteYok: "Deine Nachrichten, Befehle, Dateipfade und Dateiinhalte: nicht im Paket",
  paketKaydedildi: "Paket gespeichert.",
  paketKaydedilemedi: "Paket konnte nicht gespeichert werden",
};
