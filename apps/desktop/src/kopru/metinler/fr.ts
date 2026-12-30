import type { KopruMetinleri } from "./tr";

export const fr: KopruMetinleri = {
  baslik: "Écrire depuis Telegram",
  ayar: "Transmettre à un agent ce qui est écrit à votre bot",
  aciklama:
    "Vous écrivez à votre propre bot depuis votre téléphone, et l'agent de cet ordinateur répond. Phoenix doit rester ouvert.",
  once: "Ajoutez d'abord votre bot.",
  bot: "Votre bot",
  botNasil: "Dans Telegram, écrivez /newbot à @BotFather et collez ici le jeton qu'il vous donne.",
  botAciklama: "Son jeton est gardé dans le trousseau du système d'exploitation.",
  belirtec: "Jeton du bot",
  kaydet: "Enregistrer",
  kaldir: "Retirer",
  baslangic: "Agent qui commence un nouveau chat",
  projesiz: "Sans projet ; il travaille dans le dossier temporaire du chat.",
  klasorSec: "Choisir un dossier",
  projesizYap: "Sans projet",
  ben: "Moi",
  sen: "Voit tous vos chats.",
  baskasi: "Ne voit que les chats que cette personne a commencés.",
  cikar: "Retirer",
  kendiniEkle: "Vous ajouter",
  kendiniEkleAciklama:
    "Vous recevez un code et vous l'écrivez à votre bot. Sans code, personne ne reçoit de réponse.",
  baskasiniEkle: "Ajouter quelqu'un d'autre",
  baskasiUyari:
    "Les abonnements Claude et ChatGPT sont pour une seule personne ; les faire utiliser par d'autres peut aller contre leurs conditions.",
  ekle: "Ajouter",
  adi: "Nom",
  kodAl: "Obtenir un code",
  kod: (ad) => `Code : ${ad}`,
  kodNasil: (bot) =>
    `Écrivez ce code au bot @${bot} dans Telegram. Il sert une seule fois, pendant 10 minutes.`,
  vazgec: "Annuler",
  izinler: "Mes autorisations valent aussi quand j'écris depuis Telegram",
  izinlerAciklama:
    "Tant que c'est désactivé, chaque commande est demandée sur l'ordinateur. Si vous l'activez, quiconque tient votre téléphone peut lancer sans demande les commandes que vous avez autorisées. Cela ne vaut jamais pour les autres personnes ajoutées. Dans une discussion sans projet, chaque commande reste demandée.",
  not: "L'autorisation se donne seulement sur l'ordinateur, jamais depuis Telegram.",
  aksaklik: {
    token_refused: "Telegram n'accepte plus le jeton. Retirez le bot et ajoutez-le de nouveau.",
    token_lost:
      "Le jeton est introuvable dans le trousseau. Retirez le bot et ajoutez-le de nouveau.",
    heard_elsewhere: "Un autre programme écoute aussi ce bot. Fermez l'un des deux.",
    unreachable: "Telegram est injoignable. Nouvel essai en cours.",
  },
  uyari: {
    baslik: "Activer l'écriture depuis Telegram",
    ne: "Les personnes que vous ajoutez commencent des chats et écrivent à un agent depuis Telegram.",
    risk: "Ce que vous écrivez et ce que l'agent répond passe par les serveurs de Telegram. Toute personne qui prend votre téléphone peut écrire en votre nom.",
    koruma: "Protection",
    korumalar: [
      "Seulement les personnes ajoutées avec un code ; les autres ne reçoivent même pas de réponse",
      "L'autorisation se donne seulement sur l'ordinateur",
      "Les anciens messages arrivés quand Phoenix était fermé ne sont pas traités",
      "Aucune porte vers l'extérieur n'est ouverte sur votre ordinateur",
    ],
    vazgec: "Annuler",
    ac: "Activer",
    kapat: "Fermer",
  },
  okunamadi: "Le réglage Telegram n'a pas pu être lu",
  degismedi: "Le réglage Telegram n'a pas changé",
  sorun: {
    locked_by_policy: "Le fichier de politique de cet ordinateur ne le permet pas.",
    vault_failed: "Le trousseau du système d'exploitation n'a pas répondu.",
    not_a_token:
      "Cela ne ressemble pas à un jeton de bot. Collez tel quel ce que @BotFather vous a donné.",
    token_refused: "Telegram ne connaît pas ce jeton.",
    unreachable: "Telegram est injoignable. Vérifiez votre connexion et réessayez.",
    no_token: "Ajoutez d'abord votre bot.",
    name_needed: "Écrivez un nom de 40 lettres au plus.",
    too_many_people: "On peut ajouter 10 personnes au plus.",
    folder_needed: "Cet agent ne peut pas travailler sans projet. Choisissez un dossier.",
    no_such_folder: "Ce dossier est introuvable.",
  },
  politika: "La politique désactive l'écriture depuis Telegram.",
  denetimKisi: (sayi) =>
    sayi === 1 ? "1 personne peut écrire" : `${sayi} personnes peuvent écrire`,
};
