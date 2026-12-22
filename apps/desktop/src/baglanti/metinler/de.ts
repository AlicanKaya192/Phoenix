import type { BaglantiMetinleri } from "./tr";

export const de: BaglantiMetinleri = {
  ilkBaslik: "Verbinde einen Agenten, um zu beginnen",
  baslik: "Verbinde einen Agenten",
  kopukBaslik: "Zurzeit ist kein Agent verbunden",
  kopukAciklama:
    "Deine Sitzungen bleiben erhalten. Sobald ein Agent verbunden ist, machst du dort weiter, wo du aufgehört hast.",
  hazir: "Bereit",
  girisGerekli: "Anmeldung nötig",
  kuruluDegil: "Nicht installiert",
  desteklenmiyor: "Version nicht unterstützt",
  denenmemis: "Version nicht getestet",
  pathteYok: "nicht im PATH",
  girisYapildi: "angemeldet",
  hazirMetni:
    "Verbunden. Die Nutzung erscheint mit der Antwort auf deine erste Nachricht in der Seitenleiste.",
  girisMetni: (urun) =>
    `Die Anmeldung erfolgt im eigenen Fenster von ${urun}. Danach aktualisiert sich die Karte von selbst.`,
  yokMetni:
    "Auf diesem Computer nicht gefunden. Phoenix installiert es nicht selbst, sondern öffnet die Installationsseite im Browser.",
  eskiMetni: (kurulu, enAz) =>
    `Installiert ist ${kurulu}, nötig ist mindestens ${enAz}. Ohne Update der CLI startet keine Sitzung.`,
  yeniMetni: (denenen) =>
    `Die neueste getestete Version ist ${denenen}. Sie wird verbunden; kommt eine unbekannte Berechtigungsanfrage, stoppt die Sitzung.`,
  basla: (ad) => `Mit ${ad} beginnen`,
  nasilGuncellerim: "So aktualisierst du",
  uyariylaBaglan: "Mit Warnung verbinden",
  yerTutucu: "Verbinde zuerst einen Agenten, um zu schreiben",
  ipucu: (proje) => `${proje} · Berechtigung: jedes Mal fragen`,
  ajanBagliDegil: "Kein Agent verbunden",
  hazirYok: "0 bereit",
  bagliAjanYok: "kein Agent verbunden",
};
