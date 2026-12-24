import type { AdaMetinleri } from "./tr";

export const fr: AdaMetinleri = {
  calisiyor: (kim) => `${kim} travaille`,
  dusunuyor: (kim) => `${kim} réfléchit`,
  bilgisayarda: (kim) => `${kim} utilise l’ordinateur`,
  izinIstiyor: (kim) => `${kim} demande une autorisation`,
  cevapBekliyor: (kim) => `${kim} attend ta réponse`,
  durdu: (kim) => `${kim} s’est arrêté`,
  bitti: "Terminé",
  bosta: "Phoenix",
  calisanYok: "Aucun agent ne travaille",
  nedenler: {
    tur: "Le tour s’est terminé par une erreur",
    kapandi: "L’agent s’est fermé de façon inattendue",
  },
  aracKullandi: (sayi) => (sayi === 1 ? "1 outil utilisé" : `${sayi} outils utilisés`),
  baskaBekleyen: (sayi) =>
    sayi === 1 ? "1 autre demande en attente" : `${sayi} autres demandes en attente`,
  izinTuru: (arac) =>
    arac === null ? "Autorisation d’exécuter une commande" : `Autorisation d’utiliser ${arac}`,
  reddet: "Refuser",
  sohbetteAc: "Ouvrir dans le chat",
  phoenixiAc: "Ouvrir Phoenix",
  sesleYanitla: "J’écoute : dites « yes » ou « no ».",
  basiliTut: "Maintenir pour autoriser",
  yikici: "Cette commande peut supprimer des données.",
  uzunKomut: "La commande ne tient pas ici. Vois-la en entier dans le chat.",
  komutGizli: "La commande est masquée sur l’îlot. Autorise-la dans le chat.",

  ayar: {
    grup: "Fenêtre îlot",
    goster: "Afficher l’îlot",
    gosterAciklama: "Au bord supérieur de l’écran, quand Phoenix est en arrière-plan.",
    neZaman: "Quand l’afficher",
    zamanlar: {
      olay: "Seulement pour les événements",
      calisirken: "Quand un agent travaille",
      her: "Toujours",
    },
    ekran: "Sur quel écran",
    ekranlar: { ana: "Écran principal", fare: "Écran où se trouve la souris" },
    uzerineGelince: "Ouvrir au survol",
    uzerineGelinceAciklama: "Il s’agrandit au passage du pointeur.",
    onay: "Autoriser depuis l’îlot",
    onayAciklama:
      "Le bouton s’active après 1 seconde et doit être maintenu ; un clic accidentel ne compte pas.",
    paylasim: "Masquer lors d’un partage ou d’un enregistrement",
    paylasimAciklama: "L’îlot n’apparaît pas dans les diffusions ni les écrans partagés.",
    komut: "Afficher la commande sur l’îlot",
    komutAciklama: "Désactivé, seuls le nom de l’agent et le type d’autorisation apparaissent.",
    tamEkran: "Masquer sur les applis en plein écran",
    tamEkranAciklama: "Il n’apparaît pas sur les jeux et les films.",
    karakterGrubu: "Personnage",
    karakter: "Mouvements du personnage",
    karakterAciklama: "La crête ondule, l’œil suit la souris, un petit saut à chaque demande.",
    karakterler: { kapali: "Aucun", sakin: "Calme", canli: "Vif" },
  },
};
