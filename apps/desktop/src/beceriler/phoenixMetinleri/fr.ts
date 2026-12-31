import type { PhoenixBeceriMetinleri } from "./tr";

export const fr: PhoenixBeceriMetinleri = {
  baslik: "Compétences de Phoenix",
  anlatim:
    "Claude, Codex et Gemini regardent d'abord ici ; si la compétence n'y est pas, ils utilisent celle de leur propre programme. Un ajout prend effet dans la prochaine discussion.",
  bos: "Vous n'avez pas encore ajouté de compétence.",
  duzenle: "Modifier",
  kaldir: "Retirer",
  kaldirildi: "Retirée. Ses fichiers sont gardés ici :",
  yeni: "Nouvelle compétence",
  githubAra: "Chercher sur GitHub",
  hazirlar: "Compétences prêtes",
  hazirAnlatim:
    "Elles viennent avec Phoenix et sont désactivées. Celles que vous ajoutez sont actives. Celles de Blender, Unity et Unreal s’activent d’elles-mêmes si le programme est sur cet ordinateur ; une compétence retirée reste désactivée.",
  ekle: "Ajouter",
  eklendi: "Ajoutée",
  ad: "Nom",
  adIpucu: "exemple-competence",
  neZaman: "Quand l'utiliser",
  neZamanIpucu: "L'agent choisit la compétence d'après cette phrase",
  metin: "Que faire",
  metinIpucu: "Écrivez les étapes",
  kaydet: "Enregistrer",
  vazgec: "Annuler",
  aramaKutusu: "Chercher des compétences sur GitHub",
  aramaIpucu: "Par exemple : changelog",
  ara: "Chercher",
  araniyor: "Recherche sur GitHub…",
  aramaNotu: "Les mots que vous écrivez vont à GitHub, rien d'autre sur vous.",
  baskasininMetni:
    "D'autres personnes les ont écrites et personne ne les a vérifiées. Un agent suit le texte d'une compétence ajoutée ; lisez-le avant.",
  bulunamadi: "Aucune compétence trouvée.",
  lisansYok: "licence non indiquée",
  metniGor: "Voir le texte",
  metniGizle: "Masquer le texte",
  indirVeEkle: "Télécharger et ajouter",
  sayfasi: "Ouvrir sa page sur GitHub",
  gizliMetin:
    "Son texte contient des caractères invisibles : un agent les lit, mais vous ne les voyez pas. Vous pouvez quand même l’ajouter.",
  yalnizProgram: "Seul le programme qui lit cette compétence l'utilise.",
  phoenixeEkle: "Ajouter à Phoenix",
  degismedi: "La compétence n'a pas été ajoutée",
  kaldirilamadi: "La compétence n'a pas été retirée",
  aranamadi: "La recherche a échoué",
  dosya: (n) => (n < 2 ? `${n} fichier` : `${n.toLocaleString("fr")} fichiers`),
  program: (n) =>
    `${n < 2 ? `${n} fichier programme` : `${n.toLocaleString("fr")} fichiers programmes`} ; Phoenix n'en exécute aucun, et si un agent veut le faire, vos autorisations décident.`,
  yildiz: (n) => (n < 2 ? `${n} étoile` : `${n.toLocaleString("fr")} étoiles`),
  sorun: {
    bad_name:
      "Un nom ne peut contenir que des lettres anglaises minuscules, des chiffres et des tirets.",
    empty: "Écrivez quand l'utiliser et que faire.",
    taken: "Phoenix a déjà une compétence de ce nom.",
    gone: "Elle n'est plus là. Réessayez.",
    too_large: "Trop grande : 200 fichiers et 5 Mo au plus.",
    link: "Elle contient un lien vers un autre endroit ou un nom de fichier refusé.",
    hidden_text:
      "Son texte contient des caractères invisibles : un agent les lit, vous, vous ne les voyez pas.",
    unreachable:
      "Tous les fichiers n'ont pas pu être téléchargés. Vérifiez votre connexion et réessayez.",
    unwritable: "Impossible d'écrire sur le disque.",
  },
  aramaSorunu: {
    no_words: "Écrivez un mot à chercher.",
    no_answer: "GitHub n'a pas répondu. Vérifiez votre connexion et réessayez.",
    too_many: "GitHub n'autorise que quelques recherches par minute. Réessayez dans une minute.",
  },
  hazir: {
    "clean-code": {
      ad: "Code propre",
      anlatim: "Noms, petites parties et ce qu'il ne faut pas toucher en codant",
    },
    "tests-first": {
      ad: "Le test d'abord",
      anlatim: "Fait écrire un test qui échoue avant une fonction ou une correction",
    },
    "find-the-cause": {
      ad: "Trouver la cause",
      anlatim: "Fait chercher la vraie cause avant tout changement",
    },
    "review-a-change": {
      ad: "Relire un changement",
      anlatim: "Fait relire un changement en plusieurs passes, preuves à l'appui",
    },
    "plan-first": {
      ad: "Le plan d'abord",
      anlatim: "Fait écrire un plan court et vérifiable avant un gros travail",
    },
    "release-notes": {
      ad: "Notes de version",
      anlatim: "Fait décrire les changements du point de vue des utilisateurs",
    },
    blender: { ad: "Blender", anlatim: "Fait créer modèles, scènes et rendus dans Blender" },
    unity: {
      ad: "Unity",
      anlatim: "Fait créer scripts, scènes, tests et builds dans un projet Unity",
    },
    unreal: {
      ad: "Unreal Engine",
      anlatim: "Fait créer niveaux, objets et C++ dans un projet Unreal Engine",
    },
  },
};
