import type { PhoenixBeceriMetinleri } from "./tr";

export const de: PhoenixBeceriMetinleri = {
  baslik: "Phoenix-Skills",
  anlatim:
    "Claude, Codex und Gemini sehen zuerst hier nach und nehmen sonst den Skill ihres eigenen Programms. Ein neuer Skill gilt ab dem nächsten Chat.",
  bos: "Du hast noch keinen Skill hinzugefügt.",
  duzenle: "Bearbeiten",
  kaldir: "Entfernen",
  kaldirildi: "Entfernt. Die Dateien liegen jetzt hier:",
  yeni: "Neuer Skill",
  githubAra: "Auf GitHub suchen",
  hazirlar: "Fertige Skills",
  hazirAnlatim:
    "Sie kommen mit Phoenix und sind aus. Was du hinzufügst, ist an. Die Skills für Blender, Unity und Unreal gehen von selbst an, wenn das Programm auf diesem Computer ist; entfernst du einen, bleibt er aus.",
  ekle: "Hinzufügen",
  eklendi: "Hinzugefügt",
  ad: "Name",
  adIpucu: "beispiel-skill",
  neZaman: "Wann er gilt",
  neZamanIpucu: "Nach diesem Satz wählt der Agent den Skill",
  metin: "Was zu tun ist",
  metinIpucu: "Schreib die Schritte auf",
  kaydet: "Speichern",
  vazgec: "Abbrechen",
  aramaKutusu: "Skills auf GitHub suchen",
  aramaIpucu: "Zum Beispiel: changelog",
  ara: "Suchen",
  araniyor: "GitHub wird durchsucht…",
  aramaNotu: "Deine Suchwörter gehen an GitHub, sonst nichts über dich.",
  baskasininMetni:
    "Andere haben das geschrieben, und niemand hat es geprüft. Ein Agent folgt dem Text eines Skills, den du hinzufügst; lies ihn vorher.",
  bulunamadi: "Kein passender Skill gefunden.",
  lisansYok: "keine Lizenz angegeben",
  metniGor: "Text ansehen",
  metniGizle: "Text ausblenden",
  indirVeEkle: "Laden und hinzufügen",
  sayfasi: "Seite auf GitHub öffnen",
  gizliMetin:
    "Der Text enthält unsichtbare Zeichen: Ein Agent liest sie, du siehst sie nicht. Du kannst den Skill trotzdem hinzufügen.",
  yalnizProgram: "Diesen Skill nutzt nur das Programm, das ihn liest.",
  phoenixeEkle: "Zu Phoenix hinzufügen",
  degismedi: "Der Skill wurde nicht hinzugefügt",
  kaldirilamadi: "Der Skill wurde nicht entfernt",
  aranamadi: "Die Suche ist fehlgeschlagen",
  dosya: (n) => (n === 1 ? "1 Datei" : `${n.toLocaleString("de")} Dateien`),
  program: (n) =>
    `${n === 1 ? "1 Programmdatei" : `${n.toLocaleString("de")} Programmdateien`}; Phoenix führt keine aus. Will ein Agent das, gelten deine Berechtigungen.`,
  yildiz: (n) => (n === 1 ? "1 Stern" : `${n.toLocaleString("de")} Sterne`),
  sorun: {
    bad_name: "Ein Name darf nur kleine englische Buchstaben, Ziffern und Bindestriche enthalten.",
    empty: "Schreib auf, wann er gilt und was zu tun ist.",
    taken: "Phoenix hat schon einen Skill mit diesem Namen.",
    gone: "Er ist nicht mehr da. Versuch es noch einmal.",
    too_large: "Zu groß: höchstens 200 Dateien und 5 MB.",
    link: "Er enthält eine Verknüpfung an einen anderen Ort oder einen unzulässigen Dateinamen.",
    hidden_text: "Der Text enthält unsichtbare Zeichen: Ein Agent liest sie, du siehst sie nicht.",
    unreachable:
      "Nicht alle Dateien konnten geladen werden. Prüf die Verbindung und versuch es noch einmal.",
    unwritable: "Er konnte nicht auf die Festplatte geschrieben werden.",
  },
  aramaSorunu: {
    no_words: "Gib ein Suchwort ein.",
    no_answer: "GitHub hat nicht geantwortet. Prüf die Verbindung und versuch es noch einmal.",
    too_many:
      "GitHub erlaubt nur wenige Suchen pro Minute. Versuch es in einer Minute noch einmal.",
  },
  hazir: {
    "clean-code": {
      ad: "Sauberer Code",
      anlatim: "Namen, kleine Teile und was beim Programmieren unberührt bleibt",
    },
    "tests-first": {
      ad: "Erst der Test",
      anlatim: "Vor Funktion oder Korrektur entsteht ein fehlschlagender Test",
    },
    "find-the-cause": {
      ad: "Die Ursache finden",
      anlatim: "Vor jeder Änderung wird die eigentliche Ursache gesucht",
    },
    "review-a-change": {
      ad: "Änderung prüfen",
      anlatim: "Eine Änderung wird in mehreren Durchgängen mit Belegen geprüft",
    },
    "plan-first": {
      ad: "Erst der Plan",
      anlatim: "Vor großer Arbeit entsteht ein kurzer Plan mit prüfbaren Schritten",
    },
    "release-notes": {
      ad: "Versionshinweise",
      anlatim: "Die Änderungen werden aus Sicht der Nutzer beschrieben",
    },
    blender: { ad: "Blender", anlatim: "Modelle, Szenen und Bilder werden in Blender erstellt" },
    unity: { ad: "Unity", anlatim: "Skripte, Szenen, Tests und Builds in einem Unity-Projekt" },
    unreal: {
      ad: "Unreal Engine",
      anlatim: "Level, Objekte und C++ in einem Unreal-Engine-Projekt",
    },
  },
};
