import type { KurulumMetinleri } from "./tr";

export const fr: KurulumMetinleri = {
  ekleme: "Ne pas ajouter",
  eklendi: "ajouté",
  eklenmedi: "non ajouté",
  ajan: {
    baslik: (ad) => `Suggestion d’agent : ${ad}`,
    model: "Son modèle",
    yetkiler: "Ses autorisations",
    sec: "Choisissez ici son modèle et ses autorisations ; vous pourrez aussi les modifier dans Paramètres › Agents.",
    nerede: "Il se trouve dans Paramètres › Agents, où vous pouvez le modifier ou le supprimer.",
    roluAc: "Voir toute la présentation",
    roluKapat: "Fermer la présentation",
    ekle: "Ajouter",
    eklenemedi: "L’agent n’a pas été ajouté",
    adAlinmis: "Vous avez déjà un agent de ce nom.",
  },
  kaynak: {
    baslik: "Compétences sur GitHub",
    sor: "L’agent veut consulter les compétences à cette adresse. Phoenix ne s’y connecte pas tant que vous n’avez pas cliqué sur « Consulter ».",
    bak: "Consulter",
    bakma: "Ne pas consulter",
    yenidenBak: "Consulter à nouveau",
    bakiliyor: "Phoenix consulte les compétences à cette adresse…",
    uyari:
      "D’autres personnes les ont écrites et personne ne les a vérifiées. Les agents suivent le texte d’une compétence que vous ajoutez ; lisez-le d’abord.",
    yok: "Il n’y a aucune compétence à cette adresse.",
    ulasilamadi:
      "L’adresse est inaccessible. Le dépôt doit être public ; vérifiez aussi votre connexion.",
    zatenVar: "déjà présente",
    gosterilemiyor:
      "Une partie du texte n’apparaît pas ici telle quelle : ce peut être un exemple de mot de passe masqué ou des caractères invisibles. Vous pouvez quand même l’ajouter.",
    disarida: (n) =>
      n < 2
        ? "Une autre compétence n’est pas affichée ici. Demandez son dossier à l’agent."
        : `${n.toLocaleString("fr")} autres compétences ne sont pas affichées ici. Demandez leur dossier à l’agent.`,
    secilenleriEkle: "Ajouter la sélection",
    eklenenler: (adlar) => `Ajout : ${adlar}. Valable pour les discussions lancées désormais.`,
    eklenemedi: "Certaines n’ont pas été ajoutées",
    yapilamadi: "Cela n’a pas fonctionné",
  },
};
