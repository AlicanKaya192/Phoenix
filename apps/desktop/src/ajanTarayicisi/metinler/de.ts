import type { TarayiciMetinleri } from "./tr";

export const de: TarayiciMetinleri = {
  baslik: "Agenten-Browser",
  ayar: "Agenten dürfen in einem eigenen Browser surfen",
  aciklama:
    "Claude, Codex und Gemini öffnen von dir erlaubte Websites in einem unsichtbaren Browser, der jedes Mal leer startet. In offenen Chats ab deiner nächsten Nachricht; bei Codex nur in neuen Chats.",
  programYok: "Dafür braucht dieser Computer Microsoft Edge oder Google Chrome.",
  program: (ad: string) => `${ad} wird verwendet.`,
  siteler: "Websites ohne Nachfrage",
  sitelerAciklama:
    "Diese Websites öffnen Agenten ohne zu fragen. Es gilt nur der genaue Name, keine Subdomains.",
  siteYok: "Noch keine Website; Agenten fragen bei jeder.",
  siteAdi: "Name der Website",
  ekle: "Hinzufügen",
  kaldir: "Entfernen",
  siteyiKaldir: (site: string) => `${site}: entfernen`,
  sorulur: "Bei jeder neuen Website wird gefragt",
  sorulurAciklama:
    "Einmal pro Chat, bevor eine nicht gelistete Website geöffnet wird. Führt eine Seite zu einer anderen Website, wird das gestoppt.",
  cerez: "Zugriff auf Cookies und Websitedaten",
  cerezAciklama: "Agenten können sie nicht lesen. Beim Schließen des Browsers wird alles gelöscht.",
  gizli: "Schreiben in Passwort-, Code- und Zahlungsfelder",
  gizliAciklama:
    "Phoenix erkennt das Feld an den Angaben der Seite; sind sie irreführend, bemerkt es das nicht.",
  herZamanAcik: "immer an",
  herZamanKapali: "immer aus",
  sure: "Wie lange der Browser offen bleiben darf",
  sureAciklama: "Höchstens 3 Chats haben gleichzeitig einen Browser offen.",
  dakika: (sayi: number) => `${sayi} Min.`,
  acikOlanlar: (sayi: number) => `Gerade offen: ${sayi}`,
  bosSayfa: "leere Seite",
  kapanir: (saat: string) => `Schließt spätestens um ${saat}`,
  kapat: "Schließen",
  uyari: {
    baslik: "Agenten-Browser einschalten",
    risk: "Agenten können sich nach dem Text von Webseiten richten; eine bösartige Seite kann sie in die Irre führen.",
    koruma: "Schutz",
    korumalar: [
      "Nur Websites, die du erlaubst",
      "Seitentext gilt als Daten, nie als Befehl",
      "Zugriff auf Cookies und Schreiben in Passwort- und Zahlungsfelder sind immer aus",
    ],
    ac: "Einschalten",
  },
  okunamadi: "Die Einstellung des Agenten-Browsers konnte nicht gelesen werden",
  degismedi: "Die Einstellung des Agenten-Browsers wurde nicht geändert",
  redler: {
    locked_by_policy: "Die Richtliniendatei dieses Computers erlaubt das nicht.",
    no_browser: "Auf diesem Computer wurde weder Edge noch Chrome gefunden.",
    bad_site: "Gib den Namen einer Website ein, zum Beispiel docs.python.org.",
    too_many: "Die Liste ist voll. Entferne zuerst einen Eintrag.",
    bad_minutes: "Diese Dauer ist nicht wählbar.",
  },
  politika: "Die Richtlinie schaltet den Agenten-Browser aus.",
  denetim: (sayi: number) => `${sayi} Websites ohne Nachfrage`,
  kart: {
    fill: (ajan: string, site: string) =>
      `${ajan} möchte das Anmeldeformular auf ${site} ausfüllen`,
    open: (ajan: string, site: string) => `${ajan} möchte ${site} öffnen`,
    click: (ajan: string, site: string) => `${ajan} möchte auf ${site} klicken`,
    write: (ajan: string, site: string) =>
      `${ajan} möchte auf ${site} etwas schreiben und absenden`,
  },
  acmaNotu:
    "Bei Ja öffnet dieser Chat diese Website ohne weitere Nachfrage, bis sein Browser schließt.",
  yazilacak: "Was geschrieben wird",
  sayfaninAdi: "Die Seite nennt es:",
  adYok: "Die Seite gibt hier keinen Namen an.",
  adimlar: {
    fill: "hat das Anmeldeformular ausgefüllt",
    open: "hat die Website geöffnet",
    look: "hat die Seite angesehen",
    click: "hat geklickt",
    write: "hat geschrieben",
    scroll: "hat gescrollt",
    close: "hat den Browser geschlossen",
  },
  izle: {
    baslik: "Browser des Agenten",
    kapat: "Schließen",
    bekliyor: "Warten auf die Seite…",
    kapali: "Der Agent benutzt gerade keinen Browser.",
    kapandi: "Der Browser ist geschlossen; das ist die zuletzt gesehene Seite.",
    yalnizBakilir: "Die Seite, die der Agent sieht. Nur zum Zuschauen.",
    sayfa: (site) => `Vom Agenten geöffnete Seite: ${site}`,
    ayar: "Seite des Agenten rechts anzeigen",
    ayarAciklama:
      "Wenn ein Agent eine Website baut oder in seinem Browser unterwegs ist, öffnet sich die Seite von selbst neben dem Chat.",
  },
};
