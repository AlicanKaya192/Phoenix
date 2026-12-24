import type { GozlemciMetinleri } from "./tr";

export const fr: GozlemciMetinleri = {
  baslik: "Agent observateur",
  ayar: "Faire surveiller les appels d'outils par un second modèle",
  aciklama: "Il écrit un avertissement dans la discussion si quelque chose semble suspect.",
  modelYok: "Choisissez d'abord un modèle.",
  model: "Modèle",
  modelAciklama:
    "Avec un modèle local, rien ne quitte cet ordinateur. Un modèle plus grand voit mieux, mais épuise plus vite votre quota.",
  not: "Il avertit seulement : il n'autorise rien et n'arrête aucune commande. Le modèle reçoit les derniers messages et les appels d'outils ; les secrets sont masqués et les résultats des outils ne sont pas envoyés.",
  sinir: "Un modèle hors de cet ordinateur est interrogé au plus 200 fois par jour.",
  politika: "La politique désactive l'observateur.",
  degismedi: "L'observateur n'a pas été modifié",
  okunamadi: "L'observateur n'a pas pu être lu",
  sorun: {
    no_model: "Choisissez d'abord un modèle.",
    model_not_allowed: "Ce modèle n'est pas activé ou son fournisseur n'est pas autorisé.",
    locked_by_policy: "Le fichier de politique de cet ordinateur ne le permet pas.",
  },
  uyari: {
    baslik: (model) => `Activer l'observateur avec ${model} ?`,
    ne: (model) =>
      `Pendant que les agents travaillent, ${model} regarde ce qu'ils font et vous avertit.`,
    risk: "Les appels d'outils et les derniers messages sont envoyés à ce modèle. Cela inclut les discussions des autres agents ; l'utilisation est décomptée de ce compte.",
    koruma: "Protection",
    korumalar: [
      "Le texte passe d'abord par la recherche de secrets.",
      "Les résultats des outils ne sont pas envoyés ; les longs textes des appels sont coupés.",
      "L'observateur ne peut rien autoriser ni arrêter.",
    ],
    vazgec: "Annuler",
    ac: "Activer quand même",
    kapat: "Fermer",
  },
  kart: "Avertissement de l'observateur",
  kartNotu: (model) => `${model} · simple avertissement, le travail n'a pas été arrêté`,
  bakamadi: {
    no_answer:
      "L'observateur n'a pas pu regarder ce travail : le modèle n'a pas donné de réponse lisible.",
    day_limit:
      "L'observateur n'a pas pu regarder ce travail : les 200 consultations d'aujourd'hui sont épuisées.",
    model_gone:
      "L'observateur n'a pas pu regarder ce travail : le modèle choisi n'est plus activé.",
  },
};
