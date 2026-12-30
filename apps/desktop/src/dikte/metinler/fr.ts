import type { DikteMetinleri } from "./tr";

export const fr: DikteMetinleri = {
  sesleYaz: "Dicter",
  dil: "Langue de dictée",
  dilAciklama: "La langue dans laquelle vous parlez au micro du champ de message.",
  aciliyor: "Ouverture du micro…",
  ilkYazi: "J’écoute. Les premiers mots peuvent prendre quelques secondes ; continuez à parler.",
  dinliyor: "J’écoute. Le texte s’écrit à chaque pause ; Échap ou le micro pour terminer.",
  bitiyor: "Vos derniers mots s’écrivent…",
  dosyaYok: (boyut) =>
    `Pour dicter, il faut d’abord télécharger le modèle d’écoute : ${boyut}, une seule fois, depuis huggingface.co. Votre voix est transcrite sur cet ordinateur et n’est pas conservée.`,
  sorun: {
    no_microphone: "Aucun micro trouvé. Branchez-en un et réessayez.",
    gone: "L’écoute s’est arrêtée de façon inattendue. Le texte écrit est toujours là ; vous pouvez recommencer.",
    baslamadi: "L’écoute n’a pas pu démarrer. Réessayez.",
  },
};
