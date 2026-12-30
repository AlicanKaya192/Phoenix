import type { ProjesizMetinleri } from "./tr";

export const fr: ProjesizMetinleri = {
  projesiz: "Sans projet",
  projesizOturum: "Session sans projet",
  geciciKlasor: "dossier temporaire",
  aciklama: "Pour un travail sans projet ; l’agent commence dans un dossier temporaire vide.",
  basla: "Commencer sans projet",
  yer: "Lieu de la session",
  yeniSohbet: "Nouvelle discussion",
  acilis: "De quoi parle-t-on ?",
  acilisNotu:
    "L'agent ne touche aux fichiers que dans le dossier temporaire de cette discussion. Les commandes peuvent en sortir : chacune vous est donc demandée.",
  hazirlaniyor: "Préparation du dossier temporaire…",
  hazirlanamadi: "Le dossier temporaire n’a pas pu être créé.",
  yenidenDene: "Réessayer",
  sinir:
    "Les outils de fichiers de l’agent ne lisent et n’écrivent que dans ce dossier temporaire.",
  kabuk:
    "Les commandes shell peuvent sortir du dossier ; Phoenix ne peut pas l’empêcher et vous demande donc votre accord pour chacune.",
  silinmez: "Phoenix ne supprime pas ce dossier.",
  disariOkur: (ajan) =>
    `${ajan} ne modifie des fichiers que dans le dossier temporaire de cette discussion ; il peut lire d'autres fichiers de votre ordinateur sans demander.`,
  ajanOlmaz: (ajan) =>
    `${ajan} n’est pas utilisable sans projet : l’agent d’un plugin ne peut pas être gardé dans ce dossier.`,
  dosyaEkle: "Ajouter un fichier",
  kopyalandi: (adlar) => `Copié dans le dossier de la session : ${adlar}`,
  sirDosyasi: (ad) =>
    `${ad} n’a pas été copié : les fichiers de ce nom contiennent des clés ou des mots de passe.`,
  kopyalanamadi: (ad) => `${ad} n’a pas pu être copié.`,
  eklenemedi: "Le fichier n’a pas pu être ajouté.",
  okumaEngellendi: "Lecture bloquée : hors du dossier temporaire",
  yazmaEngellendi: "Écriture bloquée : hors du dossier temporaire",
  engelAciklama:
    "Une session sans projet n’a accès qu’aux fichiers de son dossier temporaire. Vous pouvez ajouter le fichier à la session ou ouvrir une nouvelle session dans le projet.",
  onerilenler: "Sessions suggérées",
  yerelGecmis: "d’après l’historique local",
  neden: {
    message_waiting: "Votre message n’est pas arrivé à l’agent",
    unfinished: "Le tour a été interrompu",
    failed: "Le dernier tour s’est terminé par une erreur",
  },
  surdur: "Reprendre",
  surdurAdi: (baslik) => `Reprendre : ${baslik}`,
  yalnizYerel:
    "Les suggestions viennent uniquement de l’historique des sessions sur cet ordinateur ; rien n’est envoyé.",
};
