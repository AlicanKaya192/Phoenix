import type { EkipMetinleri } from "./tr";

export const de: EkipMetinleri = {
  model: "KI und Modell",
  modelAciklama:
    "Ein neuer Chat mit diesem Agenten beginnt mit diesem Modell; im Chat kannst du es ändern.",
  modelYok: "Ohne Auswahl wird das zuletzt benutzte Modell genommen.",
  modelsiz: "Auswahl entfernen",
  bolumler: "Agenten und Rollen",
  ajanlar: "Agenten",
  roller: "Rollen",
  yeniAjan: "Neuer Agent",
  yeniRol: "Neue Rolle",
  yeniAjanAdi: "Neuer Agent",
  yeniRolAdi: "Neue Rolle",
  ajanSayisi: (n) => `${n} ${n === 1 ? "Agent" : "Agenten"}`,
  rolSayisi: (n) => `${n} ${n === 1 ? "Rolle" : "Rollen"}`,
  kuralSayisi: (n) => `${n} ${n === 1 ? "Regel" : "Regeln"}`,
  yetkiSayisi: (n) => `${n} ${n === 1 ? "Recht" : "Rechte"}`,
  rolsuz: "Keine Rolle",
  rolBulunamadi: "Rolle nicht gefunden",
  kimsede: "kein Agent hat sie",
  ajanIpucu:
    "Ein Agent hängt nicht vom Modell ab: Welches Modell auch läuft, Name, Rolle und Regeln gelten. Agenten können ihre Definition und ihre Rechte nicht ändern.",
  rolIpucu:
    "Eine Rolle setzt den Rechten eines Agenten eine Obergrenze und gibt ihm eine Anweisung mit. Sie nimmt nur weg und fügt nie etwas hinzu.",
  ajanYok: "Noch keine Agenten",
  ajanYokAciklama:
    "Füge einen Agenten hinzu und lege Namen, Regeln und Rechte fest. Ein neuer Agent liest nur Dateien.",
  rolYok: "Noch keine Rollen",
  rolYokAciklama:
    "Lege eine eigene Rolle an oder beginne mit einer fertigen. Eine fertige Rolle bekommt kein Agent von selbst.",
  ekle: "Hinzufügen",
  cogalt: "Duplizieren",
  sil: "Löschen",
  degistir: "Ändern",
  ajanAdi: "Name des Agenten",
  rolAdi: "Name der Rolle",
  tanitim: "Vorstellung",
  tanitimAciklama: "ein Satz, mit dem sich der Agent vorstellt",
  rol: "Rolle",
  rolKayip:
    "Die Rolle dieses Agenten gibt es nicht mehr. Bis du ihm eine andere gibst oder die Rolle entfernst, kann er kein Werkzeug nutzen.",
  kurallar: "Regeln (Empfehlung) · nur für diesen Agenten, das Modell hält sie womöglich nicht ein",
  kuralYok: "Keine eigenen Regeln für diesen Agenten.",
  yetkiler: "Rechte (erzwungen) · Phoenix setzt sie durch, der Agent kann sie nicht ändern",
  yetki: {
    read_files: "Dateien lesen",
    write_files: "Dateien schreiben",
    run_commands: "Shell-Befehle",
    use_web: "Web",
  },
  rolDaraltti: "durch die Rolle eingeschränkt",
  ajandaKapali: "beim Agenten aus; eine Rolle öffnet es nicht",
  programlar: "Womit er startet",
  baslar: "startet",
  baslatilmaz: "wird nicht gestartet",
  codexNeden:
    "Codex fragt Phoenix nicht, wenn es Dateien liest, nur lesende Befehle ausführt oder im Web sucht. Ist eines dieser Rechte aus, lässt es sich nicht durchsetzen; deshalb wird dieser Agent nicht mit Codex gestartet.",
  rolAlanlar: "Agenten mit dieser Rolle",
  talimat: "Anweisung",
  talimatAciklama: "eine Zeile für Agenten mit dieser Rolle",
  sinir: "Obergrenze der Rechte",
  hangiAjan: "Agent in der Tabelle",
  yetkiSutunu: "Recht",
  ajanSutunu: "Recht des Agenten",
  ajaninYetkisi: (ad) => `Recht des Agenten (${ad})`,
  rolSiniri: "Grenze der Rolle",
  gecerli: "Gilt",
  acik: "an",
  kapali: "aus",
  kimeSorar: "Wen er fragt, wenn er nicht weiterkommt",
  kimeSorarAciklama:
    "Ist ein Agent mit dieser Rolle im Raum, wird er zuerst gefragt; ohne Antwort wirst du gefragt. Er stellt nur eine Frage und bekommt keine Berechtigung.",
  sana: "Dich",
  sinirAciklama:
    "Es gilt, was Agent und Rolle beide erlauben. Was beim Agenten aus ist, öffnet eine Rolle nicht.",
  yetkiDegismez: "Bei keinem Agenten ändern sich die Rechte.",
  yetkiAcilir: "Die Rolle hält diese Rechte nicht länger zurück, sie werden geöffnet:",
  rolDegisir: (ad) => `Rolle auf „${ad}“ ändern?`,
  rolAlinir: "Agenten ohne Rolle lassen?",
  rolSilBasligi: (ad) => `Rolle „${ad}“ löschen?`,
  ajanSilBasligi: (ad) => `„${ad}“ löschen?`,
  ajanSilAciklama:
    "Sitzungen dieses Agenten bleiben in der Liste, können aber kein Werkzeug mehr nutzen.",
  kurallariDaSilinir: (n) =>
    n === 1
      ? "Seine eigene Regel wird auch gelöscht."
      : `Seine ${n} eigenen Regeln werden auch gelöscht.`,
  kimOlarak: "Arbeitet als",
  ajansiz: "Kein Agent",
  programlaOlmaz: (program) => `nicht mit ${program} gestartet`,
  ipucuOlmaz: (ad, program) =>
    `${ad} wird nicht mit ${program} gestartet; wähle ein anderes Programm oder einen anderen Agenten`,
  karakter: "Figur",
  karakterYok: "Keine Figur",
  karakterler: {
    damla: "Neugieriger Tropfen",
    bulut: "Schläfrige Wolke",
    kaktus: "Verdutzter Kaktus",
    kup: "Zahniger Würfel",
    kabak: "Kürbis mit Schnurrbart",
    mantar: "Pilz mit Brille",
    ahtapot: "Krake mit Hut",
    limon: "Grantige Zitrone",
    tas: "Grinsender Stein",
    yumurta: "Verträumtes Ei",
    kurbaga: "Musikalischer Frosch",
    alev: "Freche Flamme",
  },
  hazirRoller: {
    planlayici: {
      name: "Planer",
      instruction:
        "Teile die Arbeit in kleine Schritte und schreibe den Plan; ändere selbst keine Dateien.",
    },
    uygulayici: {
      name: "Umsetzer",
      instruction:
        "Setze den Schritt um, führe seine Tests aus und schreibe kurz, was du getan hast.",
    },
    inceleyici: {
      name: "Prüfer",
      instruction:
        "Lies den Diff und nenne jedes Problem mit seiner Zeile; ändere den Code nicht selbst.",
    },
    belgeci: {
      name: "Dokumentar",
      instruction: "Halte das Getane in Doku und Änderungsprotokoll fest; schreibe keinen Code.",
    },
  },
};
