import type { WebSayfasiMetinleri } from "./tr";

export const fr: WebSayfasiMetinleri = {
  baslik: "Ouvrir Phoenix dans le navigateur",
  ayar: "Autoriser un onglet du navigateur",
  aciklama:
    "Tu utilises Phoenix dans un onglet du navigateur de cet ordinateur. Phoenix doit rester ouvert.",
  adres: "Nouvel onglet",
  adresAciklama: (adres) => `S'ouvre à l'adresse ${adres}. On n'y entre que par ce bouton.`,
  portYok: "Aucun port libre trouvé. Désactive puis réactive.",
  ac: "Ouvrir dans le navigateur",
  karar: "Un onglet peut autoriser et changer les réglages",
  kararAciklama:
    "Tant que c'est désactivé, tu réponds aux demandes d'autorisation et changes les réglages uniquement dans la fenêtre Phoenix. Si tu l'actives, toute personne devant l'onglet peut autoriser en ton nom.",
  sekmeler: (sayi) => (sayi === 1 ? "1 onglet autorisé" : `${sayi} onglets autorisés`),
  sekmelerAciklama: "Un onglet déconnecté ferme ses chats ; pour revenir, il faut le rouvrir.",
  cikar: "Tout déconnecter",
  uyari: {
    baslik: "Autoriser un onglet du navigateur",
    ne: "L'onglet que tu ouvres lit tes chats, écrit des messages et lance de nouveaux chats.",
    risk: "Tant que l'onglet reste ouvert, toute personne qui s'assoit devant l'ordinateur peut voir tes chats.",
    koruma: "Protection",
    korumalar: [
      "127.0.0.1 uniquement ; aucun autre appareil du réseau ne peut se connecter",
      "Un onglet entre avec une adresse valable une seule fois, pendant une minute",
      "Les autres pages web et programmes ne peuvent pas entrer",
      "Les autorisations et les réglages restent dans la fenêtre Phoenix tant que tu ne les ouvres pas aussi",
    ],
    vazgec: "Annuler",
    ac: "Activer",
    kapat: "Fermer",
  },
  okunamadi: "Le réglage du navigateur n'a pas pu être lu",
  degismedi: "Le réglage du navigateur n'a pas changé",
  acilamadi: "L'onglet n'a pas pu s'ouvrir",
  sorun: {
    locked_by_policy: "Le fichier de politique de cet ordinateur ne le permet pas.",
    not_open: "La page est fermée pour le moment. Désactive puis réactive.",
    no_files: "Les fichiers de la page sont introuvables. Redémarre Phoenix.",
  },
  politika: "La politique désactive l'onglet du navigateur.",
  denetimKarar: "un onglet peut autoriser",
  sekme: {
    penceredeCevapla: "Répondre dans la fenêtre Phoenix",
    pencerede: "Cela se fait dans la fenêtre Phoenix.",
    yetki: (yol) =>
      `Cet onglet lit et écrit les chats. Pour utiliser aussi les autorisations et les réglages ici, permets-le dans la fenêtre Phoenix, sous ${yol}.`,
    kabuk: "Ce qui ouvre une fenêtre sur l'ordinateur ne marche pas dans un navigateur.",
    kapat: "Fermer",
    disarida: "Cet onglet n'est pas autorisé",
    disaridaAciklama: (yol) =>
      `Dans la fenêtre Phoenix, va dans ${yol} et clique sur « Ouvrir dans le navigateur ». L'adresse sert une seule fois ; recharger l'onglet ne le déconnecte pas.`,
    kopuk: "Phoenix est injoignable",
    kopukAciklama:
      "Phoenix est peut-être fermé, ou l'accès du navigateur désactivé. Ouvre Phoenix, puis rouvre cet onglet depuis là.",
  },
};
