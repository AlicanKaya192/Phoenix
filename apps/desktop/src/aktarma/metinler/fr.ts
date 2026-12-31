import type { AktarmaMetinleri } from "./tr";

export const fr: AktarmaMetinleri = {
  baslik: "Importer des discussions d’autres applications",
  nereden: "Depuis",
  dosyadan: "ChatGPT et claude.ai",
  ara: "Rechercher un titre ou un projet",
  sohbet: (n) => (n <= 1 ? `${n} discussion` : `${n} discussions`),
  mesaj: (n) => (n <= 1 ? `${n} message` : `${n} messages`),
  adsiz: "Discussion sans titre",
  projesiz: "Sans projet",
  projeninHepsi: (ad) => `${ad} : toutes les discussions`,
  hepsi: "Toutes",
  burada: "Dans Phoenix",
  okunuyor: "Lecture des discussions…",
  yok: (ad) => `Aucune discussion ${ad} à importer sur cet ordinateur.`,
  dosyaAnlat:
    "Ces discussions sont dans votre compte, pas sur votre ordinateur. Exportez vos données (ChatGPT : Paramètres, Gestion des données ; claude.ai : Paramètres, Confidentialité). Décompressez le fichier ZIP reçu par e-mail et choisissez le dossier.",
  klasorSec: "Choisir le dossier",
  baskaKlasor: "Choisir un autre dossier",
  dosyaSorunu: {
    no_chats: "Aucune discussion dans ce dossier. Il doit contenir un fichier conversations.json.",
    too_large: "Ce fichier est trop volumineux pour être lu.",
    unreadable: "Le dossier n’a pas pu être lu.",
  },
  nasilSurer: {
    claude:
      "La discussion est copiée, l’original reste en place. Quand vous écrivez, Claude reprend là où il s’était arrêté.",
    codex:
      "La discussion est copiée, l’original reste en place. Quand vous écrivez, Codex reprend là où il s’était arrêté.",
    gemini:
      "La discussion est copiée, l’original reste en place. Quand vous écrivez, Gemini reçoit le texte de la conversation et continue à partir de là.",
    dosya:
      "Les discussions de ChatGPT continuent avec Codex, celles de claude.ai avec Claude. Quand vous écrivez, l’agent reçoit le texte de la conversation.",
  },
  secili: (n) => (n <= 1 ? `${n} sélectionnée` : `${n} sélectionnées`),
  vazgec: "Annuler",
  aktar: "Importer",
  aktariliyor: "Importation…",
  eksik: (n) =>
    n === 1
      ? "1 discussion n’a pas pu être lue ; les autres sont là."
      : `${n} discussions n’ont pas pu être lues ; les autres sont là.`,
  olmadi: "L’importation a échoué. Réessayez.",
  aktarildi: (ad) => `Cette discussion vient de ${ad}`,
  asliDuruyor: "L’original y est toujours, inchangé.",
  kapat: "Fermer",
};
