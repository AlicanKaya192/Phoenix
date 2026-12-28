import type { TarayiciMetinleri } from "./tr";

export const fr: TarayiciMetinleri = {
  baslik: "Navigateur des agents",
  ayar: "Laisser les agents naviguer dans leur propre navigateur",
  aciklama:
    "Claude, Codex et Gemini ouvrent les sites que tu autorises dans un navigateur invisible, vide à chaque fois. Dans les discussions ouvertes, dès ton prochain message ; avec Codex, seulement dans les nouvelles.",
  programYok: "Il faut Microsoft Edge ou Google Chrome sur cet ordinateur.",
  program: (ad: string) => `${ad} est utilisé.`,
  siteler: "Sites ouverts sans demander",
  sitelerAciklama:
    "Les agents vont sur ces sites sans demander. Seul le nom exact compte, pas les sous-domaines.",
  siteYok: "Aucun site ; les agents demandent pour chacun.",
  siteAdi: "Nom du site",
  ekle: "Ajouter",
  kaldir: "Retirer",
  siteyiKaldir: (site: string) => `${site} : retirer`,
  sorulur: "Chaque nouveau site est demandé",
  sorulurAciklama:
    "Une fois par discussion, avant d'aller sur un site hors de la liste. Si une page mène à un autre site, elle est arrêtée.",
  cerez: "Accès aux cookies et aux données des sites",
  cerezAciklama:
    "Les agents ne peuvent pas les lire. Tout est supprimé à la fermeture du navigateur.",
  gizli: "Écriture dans les champs de mot de passe, de code et de paiement",
  gizliAciklama:
    "Phoenix reconnaît le champ d'après ce qu'en dit la page ; si elle trompe, il ne peut pas le voir.",
  herZamanAcik: "toujours activé",
  herZamanKapali: "toujours désactivé",
  sure: "Durée maximale du navigateur",
  sureAciklama: "Au plus 3 discussions ont un navigateur ouvert en même temps.",
  dakika: (sayi: number) => `${sayi} min`,
  acikOlanlar: (sayi: number) => `Ouverts maintenant : ${sayi}`,
  bosSayfa: "page vide",
  kapanir: (saat: string) => `Se ferme au plus tard à ${saat}`,
  kapat: "Fermer",
  uyari: {
    baslik: "Activer le navigateur des agents",
    risk: "Les agents peuvent agir selon le texte des pages web ; une page malveillante peut les tromper.",
    koruma: "Protection",
    korumalar: [
      "Seulement les sites que tu autorises",
      "Le texte des pages est une donnée, jamais une commande",
      "L'accès aux cookies et l'écriture dans les champs de mot de passe et de paiement sont toujours désactivés",
    ],
    ac: "Activer",
  },
  okunamadi: "Le réglage du navigateur des agents n'a pas pu être lu",
  degismedi: "Le réglage du navigateur des agents n'a pas changé",
  redler: {
    locked_by_policy: "Le fichier de politique de cet ordinateur ne le permet pas.",
    no_browser: "Ni Edge ni Chrome n'a été trouvé sur cet ordinateur.",
    bad_site: "Écris le nom d'un site, par exemple docs.python.org.",
    too_many: "La liste est pleine. Retire d'abord un site.",
    bad_minutes: "Cette durée ne peut pas être choisie.",
  },
  politika: "La politique désactive le navigateur des agents.",
  denetim: (sayi: number) => `${sayi} sites ouverts sans demander`,
  kart: {
    fill: (ajan: string, site: string) =>
      `${ajan} veut remplir le formulaire de connexion sur ${site}`,
    open: (ajan: string, site: string) => `${ajan} veut aller sur ${site}`,
    click: (ajan: string, site: string) => `${ajan} veut cliquer sur ${site}`,
    write: (ajan: string, site: string) => `${ajan} veut écrire sur ${site} et envoyer`,
  },
  acmaNotu:
    "Si tu acceptes, cette discussion ira sur ce site sans redemander jusqu'à la fermeture de son navigateur.",
  yazilacak: "Ce qui sera écrit",
  sayfaninAdi: "La page l'appelle :",
  adYok: "La page ne donne pas de nom ici.",
  adimlar: {
    fill: "a rempli le formulaire de connexion",
    open: "a ouvert le site",
    look: "a regardé la page",
    click: "a cliqué",
    write: "a écrit",
    scroll: "a fait défiler",
    close: "a fermé le navigateur",
  },
  izle: {
    baslik: "Navigateur de l’agent",
    kapat: "Fermer",
    bekliyor: "En attente de la page…",
    kapali: "L’agent n’utilise pas de navigateur en ce moment.",
    kapandi: "Le navigateur est fermé ; voici la dernière page vue.",
    yalnizBakilir: "La page que voit l’agent. Tu peux seulement regarder.",
    sayfa: (site) => `Page ouverte par l’agent : ${site}`,
    ayar: "Afficher la page de l’agent à droite",
    ayarAciklama:
      "Quand un agent construit un site ou navigue dans son navigateur, la page s’ouvre d’elle-même à côté du chat.",
  },
};
