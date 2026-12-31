import type { KurulumMetinleri } from "./tr";

export const de: KurulumMetinleri = {
  ekleme: "Nicht hinzufügen",
  eklendi: "hinzugefügt",
  eklenmedi: "nicht hinzugefügt",
  ajan: {
    baslik: (ad) => `Agenten-Vorschlag: ${ad}`,
    model: "Modell",
    yetkiler: "Berechtigungen",
    sec: "Wähle hier Modell und Berechtigungen; später änderst du sie unter Einstellungen › Agenten.",
    nerede: "Er steht unter Einstellungen › Agenten; dort kannst du ihn ändern oder löschen.",
    roluAc: "Ganze Vorstellung anzeigen",
    roluKapat: "Vorstellung schließen",
    ekle: "Hinzufügen",
    eklenemedi: "Der Agent wurde nicht hinzugefügt",
    adAlinmis: "Du hast schon einen Agenten mit diesem Namen.",
  },
  kaynak: {
    baslik: "Skills auf GitHub",
    sor: "Der Agent möchte die Skills unter dieser Adresse ansehen. Phoenix verbindet sich erst, wenn du auf „Nachsehen“ klickst.",
    bak: "Nachsehen",
    bakma: "Nicht nachsehen",
    yenidenBak: "Erneut nachsehen",
    bakiliyor: "Phoenix sieht sich die Skills unter dieser Adresse an…",
    uyari:
      "Andere haben sie geschrieben und niemand hat sie geprüft. Agenten folgen dem Text eines Skills, den du hinzufügst; lies ihn zuerst.",
    yok: "Unter dieser Adresse gibt es keine Skills.",
    ulasilamadi:
      "Die Adresse war nicht erreichbar. Das Repository muss öffentlich sein; prüfe auch deine Verbindung.",
    zatenVar: "schon vorhanden",
    gosterilemiyor:
      "Ein Teil des Textes erscheint hier nicht im Original: Es kann ein verdecktes Beispielpasswort sein oder unsichtbare Zeichen. Du kannst den Skill trotzdem hinzufügen.",
    disarida: (n) =>
      n === 1
        ? "Ein weiterer Skill wird hier nicht angezeigt. Bitte den Agenten um seinen Ordner."
        : `${n.toLocaleString("de")} weitere Skills werden hier nicht angezeigt. Bitte den Agenten um ihren Ordner.`,
    secilenleriEkle: "Ausgewählte hinzufügen",
    eklenenler: (adlar) => `Hinzugefügt: ${adlar}. Gilt für neu gestartete Chats.`,
    eklenemedi: "Einige wurden nicht hinzugefügt",
    yapilamadi: "Das hat nicht geklappt",
  },
};
