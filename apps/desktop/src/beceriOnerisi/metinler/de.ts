import type { OneriMetinleri } from "./tr";

export const de: OneriMetinleri = {
  baslik: (ad) => `Skill-Vorschlag: ${ad}`,
  ne: "Der Agent hat aus der fertigen Arbeit eine Methode gemacht. Fügst du sie nicht hinzu, wird nichts gespeichert.",
  incele: "Ansehen",
  kapat: "Text schließen",
  yokSay: "Ignorieren",
  ekle: "Zu Phoenix hinzufügen",
  eklendi: "hinzugefügt",
  yokSayildi: "ignoriert",
  eklenemedi: "Der Skill wurde nicht hinzugefügt",
  grup: "Skill-Vorschläge",
  ayar: "Agenten dürfen Skills vorschlagen",
  ayarAciklama:
    "Findet Claude, Codex oder Gemini in fertiger Arbeit eine Methode, die wieder nützlich wird, zeigen sie sie als Karte im Chat. Nichts wird gespeichert, bis du sie hinzufügst. Gilt für neu gestartete Chats.",
};
