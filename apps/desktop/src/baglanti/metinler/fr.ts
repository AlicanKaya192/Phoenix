import type { BaglantiMetinleri } from "./tr";

export const fr: BaglantiMetinleri = {
  ilkBaslik: "Connectez un agent pour commencer",
  baslik: "Connectez un agent",
  kopukBaslik: "Aucun agent n’est connecté pour le moment",
  kopukAciklama:
    "Vos sessions sont conservées. Dès qu’un agent est connecté, vous reprenez là où vous en étiez.",
  hazir: "Prêt",
  girisGerekli: "Connexion requise",
  kuruluDegil: "Non installé",
  desteklenmiyor: "Version non prise en charge",
  denenmemis: "Version non testée",
  pathteYok: "absent du PATH",
  girisYapildi: "connecté",
  hazirMetni:
    "Connecté. L’utilisation apparaît dans la barre latérale avec la réponse à votre premier message.",
  girisMetni: (urun) =>
    `La connexion se fait dans l’écran de ${urun}. La carte se met ensuite à jour d’elle-même.`,
  yokMetni:
    "Introuvable sur cet ordinateur. Phoenix ne l’installe pas de lui-même ; il ouvre la page d’installation dans votre navigateur.",
  eskiMetni: (kurulu, enAz) =>
    `Version installée : ${kurulu} ; minimum requis : ${enAz}. Aucune session ne démarre tant que la CLI n’est pas à jour.`,
  yeniMetni: (denenen) =>
    `La version testée la plus récente est ${denenen}. La connexion se fait ; si une demande d’autorisation inconnue arrive, la session s’arrête.`,
  basla: (ad) => `Commencer avec ${ad}`,
  nasilGuncellerim: "Comment mettre à jour",
  uyariylaBaglan: "Connecter malgré tout",
  yerTutucu: "Connectez d’abord un agent pour écrire",
  ipucu: (proje) => `${proje} · autorisations : demander à chaque fois`,
  ajanBagliDegil: "Aucun agent connecté",
  hazirYok: "0 prêt",
  bagliAjanYok: "aucun agent connecté",
};
