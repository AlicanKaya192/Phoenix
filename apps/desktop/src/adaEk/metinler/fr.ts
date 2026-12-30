import type { EkMetinleri } from "./tr";

export const fr: EkMetinleri = {
  hazir: "Commandes prêtes",
  komutlar: {
    goruntu: "Faire une capture d'écran",
    masaustu: "Afficher le bureau",
    indirilenler: "Ouvrir Téléchargements",
    belgeler: "Ouvrir Documents",
    sessiz: "Couper le son",
    duraklat: "Mettre la musique en pause",
    kilitle: "Verrouiller l'ordinateur",
  },
  ipucu: "Vous pouvez aussi les écrire ou les dire en anglais : “volume to 30”, “open Paint”.",
  olmadi: "Cela n'a pas pu être fait.",
  pano: "Historique du presse-papiers",
  panoBos: "Vous n'avez encore rien copié.",
  maskeli: "•••• masqué",
  kopyala: "Copier à nouveau",
  unut: "Retirer de la liste",
  hepsiniUnut: "Effacer l'historique",
  yapilacaklar: "Liste de tâches",
  listeBos: "Votre liste est vide.",
  yeniSatir: "Nouvelle tâche",
  ekle: "Ajouter",
  sil: "Supprimer",
  listeDolu: "La liste contient 50 lignes au plus. Supprimez-en une d'abord.",
  gizli: "texte masqué",
  ayar: {
    grup: "Autres éléments de l'île",
    bildirimler: "Notifications des autres applications",
    bildirimlerAciklama:
      "Quand une application choisie a une notification, elle s'affiche sur l'île.",
    programYok:
      "Aucune application n'a de notification pour le moment. Dès qu'il y en aura une, elle apparaîtra ici.",
    izinYok:
      "Windows ne permet pas de lire les notifications. Vous pouvez l'autoriser dans les Paramètres Windows, Confidentialité, Notifications.",
    yenile: "Actualiser",
    metniGizle: "Masquer le texte de la notification",
    metniGizleAciklama:
      "L'île n'affiche que le nom de l'application et le nombre. Les codes de connexion restent masqués même si c'est désactivé.",
    pano: "Historique du presse-papiers",
    panoAciklama: "Recopiez vos dernières copies depuis l'île.",
    yapilacaklar: "Liste de tâches",
    yapilacaklarAciklama: "Votre courte liste reste sur l'île et ne quitte jamais cet ordinateur.",
    uyari: {
      panoBaslik: "Activer l'historique du presse-papiers ?",
      panoNe:
        "Ce que vous copiez, mots de passe compris, peut rester dans l'historique tant que Phoenix est ouvert.",
      bildirimBaslik: "Afficher les notifications sur l'île ?",
      bildirimNe: "Phoenix lit les notifications Windows des applications que vous choisissez.",
      ac: "Activer",
      panoKoruma: [
        "Les copies marquées comme privées sont ignorées",
        "Un texte qui ressemble à une clé n'est pas gardé et s'affiche masqué",
        "L'historique n'est jamais écrit dans un fichier et disparaît à la fermeture de Phoenix",
      ],
      bildirimKoruma: [
        "Seulement les applications que vous choisissez",
        "Les notifications ne sont ni conservées ni données aux agents",
        "Le texte est masqué au départ",
      ],
    },
  },
  sonKopya: (sayi) => (sayi === 1 ? "dernière copie" : `${sayi} dernières copies`),
  bittiSayisi: (biten, hepsi) => `${biten} sur ${hepsi} terminées`,
  eklendi: (metin) => `Ajouté à votre liste : ${metin}`,
  yeniBildirim: (program, sayi) =>
    `${program} · ${sayi} ${sayi === 1 ? "nouvelle notification" : "nouvelles notifications"}`,
};
