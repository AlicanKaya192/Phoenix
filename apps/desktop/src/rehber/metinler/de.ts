import type { RehberMetinleri } from "./tr";

export const de: RehberMetinleri = {
  baslik: "Phoenix kennenlernen",
  bolumler: "Abschnitte",
  kapat: "Einführung schließen",
  geri: "Zurück",
  ileri: "Weiter",
  basla: "Loslegen",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "Deine Agenten",
    baslik: "Arbeitet mit deinem eigenen Konto",
    metin:
      "Phoenix vereint Claude, Codex und Gemini auf deinem Computer in einem Fenster. Du meldest dich mit deinem eigenen Abo an; dein Passwort sieht Phoenix nie. Für den Anfang genügt es, einen davon zu verbinden. Frühere Chats aus Claude Code, Codex, Antigravity und ChatGPT übernimmst du über das Menü und führst sie hier weiter.",
    dugme: "Konten öffnen",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} und ${kod}`,
    baslik: (sohbet, kod) => `${sohbet} für Fragen, ${kod} für Projekte`,
    metin: (sohbet, kod) =>
      `Mit den zwei Symbolen oben links wechselst du die Seite. In ${sohbet} stellst du Fragen und lässt Texte und Dateien erstellen. In ${kod} wählst du einen Ordner, und der Agent arbeitet mit den Dateien darin. Wenn Blender, Unity oder Unreal Engine auf deinem Computer ist, kann der Agent auch in diesem Programm arbeiten.`,
    sohbetOrnekleri: ["Vereinfache diesen Text", "Erstelle eine monatliche Budgettabelle"],
    kodOrnekleri: [
      "Finde heraus, warum die Tests scheitern, und behebe es",
      "Überarbeite die Anmeldeseite",
    ],
  },
  izin: {
    ad: "Berechtigungen",
    baslik: "Vor Wichtigem wirst du gefragt",
    metin:
      "Will ein Agent einen Befehl ausführen, erscheint eine solche Karte. Du kannst es einmal erlauben, für dasselbe nicht mehr gefragt werden oder ablehnen. Bei Befehlen, die Daten löschen, wirst du jedes Mal gefragt.",
    dugme: "Festlegen, wonach gefragt wird",
  },
  ada: {
    ad: "Insel",
    baslik: "Sieh, was passiert, auch wenn Phoenix im Hintergrund ist",
    metin:
      "Die Insel ist das kleine Fenster am oberen Bildschirmrand. Während ein Agent arbeitet, zeigt sie seinen aktuellen Schritt. Fährst du mit der Maus darüber, siehst du die Schritte; braucht er eine Erlaubnis, antwortest du gleich dort.",
    dugme: "Insel einrichten",
    is: "Hausaufgabe vorbereiten",
    adimlar: ["Aufgabe lesen", "Quellen sammeln", "Antworten schreiben", "Datei speichern"],
  },
  sesli: {
    ad: "Sprechen",
    baslik: "Sag zuerst „Phoenix“, dann deinen Wunsch",
    metin:
      "Das Mikrofon wartet nur auf den Namen, beginne deshalb jeden Wunsch mit „Phoenix“. Öffnet sich die Insel, hat es dich gehört. Darunter steht, mit welchem Modell du sprichst. Genauso kannst du es bei der Arbeit unterbrechen. Die Stimmdateien lädst du einmal in den Einstellungen. Türkisch und Englisch sind bereit, die anderen acht Sprachen wählst du in den Einstellungen; die chinesische Stimme wird eigens geladen. Deine Stimme wird auf diesem Computer in Text umgewandelt und nicht gespeichert.",
    tusAciklama:
      "Schaltet das Mikrofon in jedem Programm ein und aus. Jetzt wählen oder später in den Einstellungen.",
    dugme: "Sprechen einschalten",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "Öffnet Programme und bedient sie" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "Sagt es dir in wenigen Worten" },
      { soz: "Phoenix, switch to Opus", ne: "Wechselt das Modell" },
      { soz: "Phoenix, have Claude write a game", ne: "Gibt die Aufgabe einem anderen Agenten" },
      { soz: "Phoenix, step back", ne: "Verschwindet vom Bildschirm" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Notizen und Chats in deinem eigenen Ordner",
    metin:
      "Der Vault ist ein gewöhnlicher Ordner auf deinem Computer und wird in den Einstellungen eingeschaltet. Nutzt du Obsidian, kannst du deinen eigenen Vault verbinden oder deine Notizen kopieren. Beginnst du einen neuen Chat, wirst du gefragt, ob er dort gespeichert werden soll. Agenten lesen deine Notizen nur, wenn du es erlaubst.",
    dugme: "Vault einrichten",
    klasorler: ["Chats", "Entscheidungen", "Ideen", "Projekte"],
    not: "Wochenendplan",
    satirlar: ["Samstag früh losfahren.", "Zwei Möglichkeiten für das Hotel:"],
    bag: "Hotelvergleich",
  },
  harita: {
    ad: "Vault-Karte",
    baslik: "Alle Notizen rund um das Gehirn",
    metin:
      "Diese Karte siehst du, wenn du den Vault öffnest. Zuletzt geänderte Notizen liegen nah am Gehirn, ältere weiter außen; jedes Segment ist ein Ordner. Ein Klick auf einen Namen öffnet die Notiz. Du kannst auch zu den Ansichten Gruppen und Ebene wechseln.",
  },
  telefon: {
    ad: "Telefon",
    baslik: "Unterwegs am Telefon weitermachen",
    metin:
      "Installiere die Phoenix-App auf deinem Android-Telefon und kopple es mit diesem Computer. Du liest deine Chats, schreibst dem Agenten und beantwortest seine Anfragen. Dafür muss der Computer eingeschaltet und im selben Netzwerk wie das Telefon sein.",
    dugme: "Telefon hinzufügen",
    sohbetler: ["Monatliche Budgettabelle", "Anmeldeseite", "Wochenendplan"],
  },
  kisayollar: {
    ad: "Tastenkürzel",
    baslik: "Die Tasten, die du am häufigsten brauchst",
    metin:
      "Du kannst alle in den Einstellungen ändern. Diese Einführung findest du jederzeit im Menü oben links wieder.",
    dugme: "Alle Tastenkürzel",
    yeni: "Neuer Chat",
    ara: "Chats durchsuchen",
    palet: "Jeden Befehl nach Namen finden",
    ayarlar: "Einstellungen",
  },
};
