import type { HafizaMetinleri } from "./tr";

const adet = (sayi: number, tek: string, cok: string) => `${sayi} ${sayi === 1 ? tek : cok}`;
const eintraege = (sayi: number) => adet(sayi, "Eintrag", "Einträge");

export const de: HafizaMetinleri = {
  hafiza: "Gedächtnis",
  kullan: "Agenten dürfen das Gedächtnis nutzen",
  kullanAciklama:
    "Ein Agent schlägt vor, was er gelernt hat; stimmst du zu, können spätere Sitzungen es finden. Ein gefundener Eintrag geht an den Anbieter des suchenden Agenten.",
  yeniOturumda: "Einschalten gilt für Sitzungen, die danach beginnen; Ausschalten wirkt sofort.",
  ara: "Gedächtnis durchsuchen",
  kapsam: "Projekt",
  kayitSayisi: eintraege,
  kapsamNotu: "Einträge anderer Projekte erscheinen in dieser Suche nicht.",
  projeYok:
    "Noch kein Projekt. Sobald du in einem Ordner eine Sitzung startest, stehen seine Einträge hier.",

  bekleyen: "Wartet auf deine Zustimmung",
  bekleyenNotu: "ohne deine Zustimmung wird nichts gespeichert und keinem Agenten gegeben",
  bekleyenYok: "Kein Vorschlag wartet auf deine Zustimmung.",
  onerdi: (ad) => `${ad} hat einen Eintrag vorgeschlagen`,
  birlestirmeOnerisi: "Vorschlag zum Zusammenführen",
  yerineGecer:
    "Wenn du speicherst, tritt er an die Stelle dieser Einträge; die Originale kommen ins Archiv:",
  mesajAni: (saat) => `Nachricht ${saat}`,
  reddet: "Ablehnen",
  kaydet: "Speichern",
  yazilmadi: (ad, saat) =>
    `${ad}, ${saat}: Der Vorschlag enthielt ein Geheimnis und wurde nicht geschrieben.`,

  kayitlar: "Einträge",
  kayit: "Eintrag",
  oneren: "Vorgeschlagen von",
  tarih: "Datum",
  kayitYok: "Dieses Projekt hat keine Einträge.",
  bulunamadi: "Kein Eintrag passt zu dieser Suche.",
  kaynakIzi: "Herkunft",
  oturum: "Sitzung",
  mesaj: "Nachricht",
  onaylayan: "Zugestimmt",
  sen: (an) => `Du · ${an}`,
  oturumYok: "die Sitzung ist nicht mehr in der Liste",
  mesajaGit: "Zur Nachricht",
  birlestirme: "Zusammenführen",
  yerineGectigi: "Steht für",
  geriAl: "Zusammenführung rückgängig machen",
  sil: "Eintrag löschen",
  arsiv: "Archiv",
  arsivNotu: "kein Agent erhält diese Einträge",
  geriGetir: "Zurückholen",
  veriNotu: "Text aus dem Gedächtnis erhält ein Agent als Daten; er gilt nicht als Anweisung.",

  yazim: "Schreiben ins Gedächtnis",
  yazimAd: "Was Agenten schreiben",
  yazimAciklama: "Es ist ein Vorschlag; ohne deine Zustimmung wird nichts gespeichert.",
  sirAd: "Suche nach Geheimnissen",
  sirAciklama: "Ein Eintrag, der die Prüfung nicht besteht, wird nicht geschrieben.",
  projelerArasi: "Suche über Projekte hinweg",
  projelerArasiAciklama: "Die Suche findet nie Einträge eines anderen Projekts.",
  herZamanAcik: "immer an",
  herZamanKapali: "immer aus",

  kapaliGelir: "anfangs aus",
  otomatik: "Automatisch zusammenführen",
  otomatikAciklama: "Höchstens einmal am Tag fasst ein Modell ähnliche Einträge zu einem zusammen.",
  otomatikUyari:
    "Danach gehen Einträge zum Zusammenführen an ein Modell, und das verbraucht Token.",
  ajan: "Zusammenführendes Modell",
  ajanAciklama:
    "Die Einträge werden an dieses Modell gesendet. Wählst du eine andere KI, geht das Zusammenführen aus und du musst es neu einschalten.",
  sinir: "Ausgabenlimit",
  sinirAciklama:
    "Am Limit hört das Zusammenführen auf. Ein Lauf mit unbekannten Kosten zählt, als hätte er es aufgebraucht.",
  gundeEnCok: (tutar) => `Höchstens ${tutar} am Tag`,
  asillari: "Originale zusammengeführter Einträge",
  asillariAciklama: "Sie kommen ins Archiv; kein Eintrag wird gelöscht.",
  denetle: "Jetzt prüfen",
  lint: "Ähnliche und veraltete Einträge",
  lintAciklama:
    "Findet auf diesem Computer Einträge, die dasselbe sagen oder eine Datei nennen, die das Projekt nicht hat.",
  yalnizOneri: "macht nur Vorschläge",
  bulguYok: "Keine ähnlichen oder veralteten Einträge gefunden.",
  benzer: "Sagt womöglich dasselbe",
  dosyaYok: (yol) => `Nicht im Projekt: ${yol}`,

  gunluk: "Prüfprotokoll",
  bugunOlay: (sayi) => `heute · ${adet(sayi, "Ereignis", "Ereignisse")}`,
  gunlukYok: "Noch keine Ereignisse.",
  ne: {
    onerdi: (ad) => `${ad} schlug vor`,
    okudu: (ad) => `${ad} las`,
    kaydettin: "Du hast gespeichert",
    reddettin: "Du hast abgelehnt",
    sildin: "Du hast gelöscht",
    getirdin: "Du hast zurückgeholt",
    birlestirdin: "Du hast zusammengeführt",
    geriAldin: "Du hast eine Zusammenführung aufgehoben",
    denetim: "Prüfung",
    birlestirme: "Zusammenführen",
    yedek: "Aus einer Sicherung",
  },
  ayrinti: {
    bekliyor: "wartet auf Zustimmung",
    okunan: (sayi) => `${eintraege(sayi)}, als Daten`,
    sir: "enthielt ein Geheimnis, nicht geschrieben",
    uzun: "war zu lang, nicht geschrieben",
    cok: "zu viele Vorschläge, nicht geschrieben",
    arsive: (sayi) => `${eintraege(sayi)} ins Archiv verschoben`,
    arsivden: (sayi) => `${eintraege(sayi)} aus dem Archiv zurück`,
    bulgu: (sayi) => `${adet(sayi, "Vorschlag", "Vorschläge")}, kein Eintrag geändert`,
    soruldu: "ein Modell wurde gefragt",
    oneri: (sayi, tutar) => `${adet(sayi, "Vorschlag", "Vorschläge")} · ${tutar}`,
    tutarYok: "Kosten unbekannt",
    cevapYok: "das Modell gab keine Antwort",
    sinir: "am täglichen Ausgabenlimit angehalten",
    yenidenOnay: (sayi) =>
      `${adet(sayi, "Eintrag wartet", "Einträge warten")} erneut auf Zustimmung`,
  },

  acmaBasligi: "Automatisches Zusammenführen einschalten",
  acmaRiski:
    "Danach liest ein Modell die Einträge und schlägt vor, ähnliche zu einem zusammenzufassen. Das verbraucht Token bis zum Ausgabenlimit, und der neue Text kann von den Originalen abweichen.",
  koruma: "Schutz",
  korumaOnay: "Ein zusammengeführter Eintrag wird erst mit deiner Zustimmung geschrieben",
  korumaArsiv: "Die Originale kommen ins Archiv und werden nicht gelöscht",
  korumaSinir: "Am Ausgabenlimit wird angehalten",
  korumaGunluk: "Jede Zusammenführung steht im Prüfprotokoll",
  ac: "Einschalten",

  silBasligi: "Eintrag löschen",
  silAciklama:
    "Der Text wird auch aus der Datenbank von Phoenix gelöscht und lässt sich nicht zurückholen. Im Protokoll steht nur, dass du einen Eintrag gelöscht hast. Frühere Sicherungen und was der Agent im Chat schrieb, bleiben unverändert.",

  degisti: "Der Eintrag hat sich inzwischen geändert; die Liste wurde neu geladen.",
  yapilamadi: "Das hat nicht geklappt",
  sohbetOnerisi: "Vorschlag fürs Gedächtnis",
  sohbetKaydedildi: "Im Gedächtnis gespeichert",
  sohbetYok: "Dieser Vorschlag steht nicht im Gedächtnis",
  politika: "Die Richtlinie verschließt das Gedächtnis vor Agenten.",
  acikMi: (acik) => `Gedächtnis der Agenten: ${acik ? "an" : "aus"}`,
};
