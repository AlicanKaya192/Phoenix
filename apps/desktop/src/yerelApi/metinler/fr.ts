import type { YerelApiMetinleri } from "./tr";

export const fr: YerelApiMetinleri = {
  baslik: "API locale",
  ayar: "Laisser les scripts de cet ordinateur interroger Phoenix",
  aciklama:
    "Un script à toi lit tes discussions ou écoute ce qui se passe. Il ne peut ni lancer une discussion, ni écrire un message, ni donner une autorisation.",
  adres: "Adresse",
  adresAciklama: "Accessible uniquement depuis cet ordinateur.",
  portYok: "Aucun port libre. Désactive-la puis réactive-la.",
  anahtarlar: {
    read: {
      ad: "Clé de lecture",
      aciklama: "Lit la liste des discussions, leur état et ce qui y est écrit.",
    },
    notify: {
      ad: "Clé de notification",
      aciklama: "Entend seulement que quelque chose s'est passé ; elle ne voit rien d'écrit.",
    },
  },
  yok: "non créée",
  olustur: "Créer",
  yenile: "Renouveler",
  yenileIpucu: "Crée une nouvelle clé ; l'ancienne cesse aussitôt de fonctionner.",
  kaldir: "Retirer",
  kopyala: "Copier",
  kopyalandi: "Copiée",
  kasa: "Les clés sont conservées dans le trousseau du système d'exploitation.",
  nasil: (baslik) => `Le script envoie la clé dans l'en-tête ${baslik}. Il peut demander :`,
  sorular: {
    status: "combien d'agents travaillent et combien t'attendent",
    sessions: "les discussions et leur état",
    messages: "ce qui est écrit dans une discussion",
    events: "ce qui se passe, en direct (avec la clé de notification)",
  },
  sohbetYeri: "discussion",
  uyari: {
    baslik: "Activer l'API locale",
    ne: "Tout programme qui connaît une clé peut interroger Phoenix tant qu'il s'exécute sur cet ordinateur.",
    risk: "Un programme qui obtient la clé de lecture peut lire toutes tes discussions. Ne la donne qu'à tes propres scripts.",
    koruma: "Protection",
    korumalar: [
      "127.0.0.1 uniquement ; aucun autre appareil du réseau ne peut se connecter",
      "Les pages web sont refusées même si elles connaissent une clé",
      "Des clés séparées pour la lecture et les notifications ; aucune n'existe avant que tu la crées",
      "Aucune clé ne peut lancer un travail ni donner une autorisation",
    ],
    vazgec: "Annuler",
    ac: "Activer",
    kapat: "Fermer",
  },
  okunamadi: "L'API locale n'a pas pu être lue",
  degismedi: "L'API locale n'a pas changé",
  sorun: {
    locked_by_policy: "Le fichier de politique de cet ordinateur ne l'autorise pas.",
    vault_failed: "Le trousseau du système d'exploitation n'a pas répondu.",
    key_missing: "Cette clé n'existe plus. Crée-la de nouveau.",
  },
  politika: "La politique désactive l'API locale.",
  denetimOkur: "il y a une clé de lecture",
};
