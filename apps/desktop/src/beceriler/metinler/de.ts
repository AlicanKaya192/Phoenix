import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("de");
const adet = (sayi: number, tek: string, cok: string) => `${s(sayi)} ${sayi === 1 ? tek : cok}`;
const komut = (sayi: number) => adet(sayi, "Befehl", "Befehle");
const beceri = (sayi: number) => adet(sayi, "Skill", "Skills");

export const de: BeceriMetinleri = {
  kutuphane: "Bibliothek",
  komutlar: "Befehle",
  beceriler: "Skills",
  gosterilen: "Angezeigte Art",
  komut: "Befehl",
  beceri: "Skill",
  kaynak: "Quelle",
  kapsam: "Bereich",
  kullanici: "Benutzer",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Befehle und Skills durchsuchen",
  araIpucu: "Name, Beschreibung oder Pfad",

  tarama: "Durchsuchte Ordner",
  saltOkur: "Die Suche liest nur und ändert keine Datei.",
  sonTarama: (zaman) => `Letzte Suche: ${zaman}`,
  yenidenTara: "Erneut suchen",
  bakiliyor: "Ordner werden durchsucht…",
  projeler: "Projektordner sind die der Projekte, zu denen es in Phoenix einen Chat gibt.",
  yalnizcaYerel:
    "Befehle und Skills kommen nur aus Dateien auf diesem Computer. Es gibt keinen Download und keinen Marktplatz.",
  kisaltildi: "Die Liste ist gekürzt: Die Ordner enthalten mehr Dateien, als Phoenix ansieht.",
  bos: "Keine Befehle oder Skills gefunden",
  bosAciklama:
    "Claude Code, Codex und Gemini lesen sie aus ihren eigenen Ordnern: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills und im Projekt .agents/skills. Lege dort eine Datei ab, dann erscheint sie hier.",
  komutYok: "Keine Befehle.",
  beceriYok: "Keine Skills.",
  sonucYok: (aranan) => `Kein Treffer für „${aranan}“.`,

  sorun: {
    link: "Eine Verknüpfung zu einem anderen Ort; Phoenix folgt Verknüpfungen nicht.",
    too_large: "Zu groß, um hier geöffnet zu werden.",
    not_text: "Lässt sich nicht als Text lesen.",
    unreadable: "Nicht lesbar. Vielleicht fehlt dir die Berechtigung für diese Datei.",
    gone: "Nicht mehr vorhanden. Suche erneut.",
    read_only: "Als schreibgeschützt markiert; kann nicht geändert werden.",
    unwritable:
      "Konnte nicht geschrieben oder der alte Text nicht aufbewahrt werden; die Datei ist unverändert.",
  },
  taranamadi: "Die Ordner konnten nicht gelesen werden",
  acilamadi: "Die Datei konnte nicht geöffnet werden",
  farkAlinamadi: "Der Unterschied konnte nicht angezeigt werden",
  kaydedilemedi: "Nicht gespeichert",

  yerelDosya: "nur lokale Datei",
  metni: (ad) => `Text von ${ad}`,
  farkiGor: "Unterschied ansehen",
  fark: "Unterschied vor dem Speichern",
  farkEksik: (sayi) => `${adet(sayi, "Zeile", "Zeilen")} des Unterschieds nicht angezeigt.`,
  sirVar: (satir) =>
    `Zeile ${s(satir)} enthält etwas, das wie ein Schlüssel oder Passwort aussieht. Agenten lesen diese Datei; wenn es dort nicht stehen muss, entferne es vor dem Speichern.`,
  kaydet: "Speichern",
  iptal: "Abbrechen",
  kaydedilmedi: "Es gibt nicht gespeicherte Änderungen.",
  birak: "Änderungen verwerfen",
  duzenlemeyeDon: "Weiter bearbeiten",
  kaydedildi: "Gespeichert. Der alte Text liegt hier:",
  degisti: "Die Datei wurde inzwischen geändert",
  degistiNeden: "Es wurde nichts gespeichert; dein Text ist noch hier.",
  yeniHaliyleKarsilastir: "Mit der neuen Fassung vergleichen",
};
