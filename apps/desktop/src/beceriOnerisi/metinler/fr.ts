import type { OneriMetinleri } from "./tr";

export const fr: OneriMetinleri = {
  baslik: (ad) => `Suggestion de compétence : ${ad}`,
  ne: "L’agent a tiré une méthode du travail terminé. Si vous ne l’ajoutez pas, rien n’est enregistré.",
  incele: "Examiner",
  kapat: "Fermer le texte",
  yokSay: "Ignorer",
  ekle: "Ajouter à Phoenix",
  eklendi: "ajoutée",
  yokSayildi: "ignorée",
  eklenemedi: "La compétence n’a pas été ajoutée",
  grup: "Suggestions de compétences",
  ayar: "Laisser les agents suggérer des compétences",
  ayarAciklama:
    "Quand Claude, Codex ou Gemini tire d’un travail terminé une méthode réutilisable, il la montre en carte dans la discussion. Rien n’est enregistré avant que vous l’ajoutiez. Valable pour les discussions lancées désormais.",
};
