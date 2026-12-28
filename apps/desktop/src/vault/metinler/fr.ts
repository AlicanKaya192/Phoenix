import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("fr");
const adet = (sayi: number, tek: string, cok = `${tek}s`) => `${s(sayi)} ${sayi < 2 ? tek : cok}`;

export const fr: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Vue du vault",
  notlar: "Notes",
  harita: "Carte",
  yeniNot: "Nouvelle note",
  yeniNotAdi: "Nom de la note",
  yeniNotIpucu: "Pour un dossier, utilise / : decisions/plan",
  olustur: "Créer",
  vazgec: "Annuler",
  notlardaAra: "Chercher dans les notes",
  kisayolAra: "Ctrl O",
  sonuclar: (sayi) => adet(sayi, "résultat"),
  sonucYok: (aranan) => `« ${aranan} » n’apparaît dans aucune note.`,
  notSayisi: (sayi) => adet(sayi, "note"),
  disaridaKalan: (sayi) => `${adet(sayi, "élément non affiché", "éléments non affichés")}`,
  disaridaKalanNeden:
    "Les liens, les fichiers trop gros ou qui ne sont pas du texte et les noms que certains ordinateurs ne peuvent pas garder ne figurent pas dans la liste.",
  sohbeteDon: "Retour à la discussion",
  agac: "Notes et dossiers",

  duzenle: "Modifier",
  kaydet: "Enregistrer",
  copeTasi: "Mettre à la corbeille",
  ajanlaDuzenle: "Modifier avec un agent",
  aktar: "Transférer",
  notMetni: "Texte de la note",
  kaydedilmedi: "Des modifications ne sont pas enregistrées.",
  degisiklikleriBirak: "Abandonner les modifications",
  ajanYazdi: (ajan) => `Écrite par ${ajan}`,
  baglananlar: "Notes liées à celle-ci",
  baglananYok: "Aucune note ne mène à celle-ci.",
  boyleNotYok: "Cette note n’existe pas",
  yapi: "Structure",
  yapiyiKimKuruyor: "Qui définit la structure",
  ben: "Moi",
  ajanlar: "Agents",
  yapiAciklama:
    "Avec « Agents », des dossiers et des liens sont proposés pour les nouvelles notes, puis appliqués avec ton accord.",

  kapaliBaslik: "Le vault est désactivé",
  kapaliAciklama:
    "Le vault garde tes notes sur cet ordinateur, en simples fichiers Markdown. Active-le dans les réglages pour l’utiliser.",
  ayarlariAc: "Ouvrir les réglages du vault",
  okunamadiBaslik: "Impossible de lire le dossier du vault",
  okunamadiAciklama:
    "Il a peut-être été déplacé ou supprimé, ou se trouve sur un disque non connecté.",
  yenidenDene: "Réessayer",
  bosBaslik: "Le vault est vide",
  bosAciklama: "Écris ta première note, ou place tes fichiers Markdown dans le dossier du vault.",
  bosHarita:
    "La première braise s’allume ici avec ta première note. Quand les notes se lient entre elles, des groupes se forment.",
  henuzNotYok: "Pas encore de note",
  notSec: "Choisis une note à gauche.",
  notKayboldu: "Cette note n’existe plus, ou n’est plus lisible comme du texte.",

  ikiKopya: (benim, onlarin) =>
    `La note a changé ailleurs entre-temps. Cette version reste sous « ${onlarin} » ; la tienne est enregistrée sous « ${benim} ».`,
  sirVar: (satir) =>
    `Non enregistrée : la ligne ${satir} contient un texte qui ressemble à une clé ou à un mot de passe. Retire-le et enregistre à nouveau.`,
  sirGizli: (satir) =>
    `La ligne ${satir} de cette note contient un texte qui ressemble à une clé ou à un mot de passe. Phoenix le masque, et la note ne peut pas être modifiée ici. Ouvre le fichier dans un autre programme et retire ce texte.`,
  gecersizAd:
    'Ce nom ne peut pas être utilisé. Évite < > : " \\ | ? *, ainsi qu’un point ou une espace au début ou à la fin ; Windows se réserve des noms comme CON et NUL.',
  cokBuyuk: "Non enregistrée : la note dépasse 1 Mo.",
  tasindi: (ad) => `« ${ad} » est dans la corbeille.`,
  klasorTasindi: (ad, sayi) =>
    sayi === 0
      ? `Le dossier « ${ad} » a été supprimé.`
      : `Le dossier « ${ad} » et ses notes (${s(sayi)}) sont dans la corbeille.`,
  klasorKaldi: (ad, sayi) =>
    `Le dossier « ${ad} » reste, car il contient des fichiers qui ne sont pas des notes. Notes mises à la corbeille : ${s(sayi)}.`,
  tasinmadi:
    "La note a changé entre-temps et n’a donc pas été déplacée. Regarde-la telle qu’elle est et réessaie.",
  yapilamadi: "Cela n’a pas fonctionné",
  kapat: "Fermer",

  copKutusu: "Corbeille",
  copAciklama:
    "Les versions supprimées ou remplacées sont gardées ici tant que tu ne les supprimes pas.",
  copuBosalt: "Vider la corbeille",
  kaliciSil: "Supprimer définitivement",
  copBosaltSoru: (sayi) =>
    `Supprimer définitivement tout le contenu de la corbeille (${s(sayi)}) ? C’est irréversible.`,
  copSilSoru: (ad) => `Supprimer définitivement « ${ad} » ? C’est irréversible.`,
  kaliciSilindi: (sayi) => `Supprimé définitivement : ${s(sayi)}.`,
  copBos: "La corbeille est vide.",
  geriGetir: "Restaurer",
  silindi: "supprimée",
  uzerineYazildi: "remplacée",
  geriGeldi: (ad) => `« ${ad} » est de retour.`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `${adet(notlar, "note")} · ${adet(kumeler, "groupe")} · ${adet(baglar, "lien")}`,
  haritadaAra: "Chercher sur la carte",
  eslesme: (sayi) => adet(sayi, "correspondance"),
  eslesmeYok: "aucune correspondance",
  haritaGorunumu: "Vue de la carte",
  gorunum: { kume: "Groupes", halka: "Anneau", duzlem: "Plan" },
  notIpucu: "Clic : voir ses liens · Double-clic : ouvrir",
  gorunumAciklama: {
    kume: "Chaque bulle est un dossier, et ses points sont tes notes. Clique sur une bulle pour y entrer, une seconde fois pour en sortir.",
    halka:
      "Tes notes entourent le cerveau : les plus récentes à l’intérieur, les plus anciennes à l’extérieur. Chaque tranche est un dossier. Un clic sur un nom ouvre la note.",
    duzlem:
      "Chaque point est une note, chaque trait un lien entre deux notes. Tu peux saisir un point et le tirer.",
  },
  gorunumDuyurusu: (ad) => `Vue : ${ad}`,
  sahne:
    "Carte des notes. Les flèches mènent à une note voisine, Entrée l’ouvre, Échap annule la sélection. La liste de droite contient la même chose.",
  lejant: {
    renk: "Couleur",
    kume: "groupe",
    parlaklik: "Éclat",
    yas: "âge",
    bugun: "aujourd’hui",
    eski: "ancien",
    tane: "Grains",
    bag: "liens",
  },
  uzaklastir: "Zoom arrière",
  yakinlastir: "Zoom avant",
  sifirla: "Réinitialiser la vue",
  hareketiDurdur: "Arrêter le mouvement",
  hareketiBaslat: "Lancer le mouvement",
  haritaListesi: "Liste de la carte",
  fareIpucu: "Glisser : tourner · Molette : zoomer · Double-clic : réinitialiser",
  duzFareIpucu: "Glisser : déplacer · Molette : zoomer · Double-clic sur une note : ouvrir",
  tusIpucu: "Flèches : note voisine · Entrée : ouvrir · Échap : désélectionner",
  kumeler: "Groupes",
  kumelerBos:
    "Pas encore de note. Les groupes et les derniers changements s’afficheront ici dès la première.",
  sonDegisenler: "Modifiées récemment",
  bagSayisi: (sayi) => adet(sayi, "lien"),
  seciliNot: "Note sélectionnée",
  klasor: "Dossier",
  degisti: "Modifiée",
  bag: "Liens",
  notuAc: "Ouvrir la note",
  secimiBirak: "Désélectionner",
  secimBirakildi: "Sélection annulée",
  bagliNotlar: "Notes liées",
  arama: "Recherche",
  aramaBos: (aranan) => `Aucune note ne correspond à « ${aranan} ».`,
  aramayiTemizle: "Effacer la recherche",
  eslesenNotlar: "Notes correspondantes",
  ilkler: (sayi) => `Les ${s(sayi)} premières notes sont affichées.`,
  kumelereDon: "Retour aux groupes",
  kumeOzeti: (sayi, hafta) =>
    `${adet(sayi, "note")} · ${adet(hafta, "modifiée", "modifiées")} cette semaine`,
  sonDegisenOnce: "les plus récentes d’abord",
  sigmayanAd: (sayi) =>
    `Pas de place pour ${adet(sayi, "nom de groupe", "noms de groupe")} ; la liste de droite les a tous`,
  bantlar: ["cette semaine", "ce mois-ci", "plus ancien"],
  anaKlasor: "Dossier principal",
  digerKlasorler: "Autres dossiers",
  cizilemiyor:
    "Cet ordinateur ne peut pas dessiner la carte. La liste de droite contient la même chose.",

  ayar: {
    kullan: "Utiliser le vault",
    kullanAciklama: "Un espace pour des notes Markdown dans Phoenix.",
    konum: "Emplacement",
    konumAciklama: "Les notes sont de simples fichiers ; d’autres applis peuvent les ouvrir.",
    konumDegistir: (klasor) => `Emplacement : ${klasor}. Choisir un autre dossier`,
    yapi: "Qui doit définir la structure",
    yapiAjanlar: "Les agents proposent, j’approuve",
    vaultuAc: "Ouvrir le vault",
    ajanlar: "Les agents et le vault",
    oku: "Laisser les agents lire le vault",
    okuAciklama:
      "Les notes sont données à l’agent comme des données, jamais comme des consignes. Une note lue part vers le service de modèle que l’agent utilise.",
    kabuk: "Laisser aussi lire les agents qui peuvent lancer des commandes",
    kabukAciklama:
      "Un tel agent pourrait envoyer ailleurs ce qu’il lit. Les agents des nouvelles sessions peuvent lancer des commandes ; sans ce réglage, ils ne voient pas le vault.",
    yaz: "Laisser les agents écrire dans le vault",
    yazAciklama:
      "Une note écrite par un agent indique l’agent et la session. Ton accord est demandé à chaque fois.",
    yeniOturumda:
      "Dans les sessions en cours, les outils apparaissent après le redémarrage de la session.",
    sir: "Détecteur de secrets",
    sirAciklama: "Une note qui contient une clé ou un mot de passe n’est ni écrite ni transférée.",
    klasorOlmaz: "Ce dossier ne peut pas être utilisé",
    klasorOlmazNeden:
      "Ton dossier personnel lui-même, le dossier de données de Phoenix et un projet où travaille un agent ne peuvent pas être le vault. Choisis un dossier vide ou celui de tes notes.",
    aktarim: "Transfert et synchronisation",
    esitleme: "Synchroniser entre appareils",
    esitlemeAciklama: "Gratuit ; chiffré d’appareil à appareil.",
    eslesmis: "Appareils associés seulement",
    eslesmisAciklama:
      "Le Bluetooth et le réseau local ne font que transporter ; le code d’association prouve l’identité.",
    toplu: "Demander avant un changement en masse",
    topluAciklama: "Une synchronisation qui supprime ou modifie plus de 20 notes s’arrête.",
    copKisa: "Les versions supprimées ou remplacées sont gardées.",
    otuzGun: "30 jours",
  },

  obsidian: {
    baglan: "Connecter Obsidian",
    baglanAciklama:
      "Le dossier connecté devient le vault de Phoenix ; les deux applications utilisent les mêmes notes, rien n’est copié. Les agents commencent sans accès.",
    bagla: "Connecter",
    bagli: "Connecté",
    kes: "Déconnecter",
    kesAciklama:
      "Phoenix revient à son propre dossier. Tes notes dans Obsidian ne sont pas modifiées.",
    bulunamadi:
      "Aucun vault Obsidian trouvé sur cet ordinateur. Tu peux choisir son dossier toi-même.",
    icAd: "Importer depuis Obsidian",
    icAciklama:
      "Une copie de tes dossiers, notes et pièces jointes arrive dans Phoenix. Tes fichiers dans Obsidian ne changent pas.",
    disAd: "Envoyer vers Obsidian",
    disAciklama: "Une copie de ton vault dans Phoenix va dans le dossier que tu choisis.",
    klasorSec: "Choisir un dossier",
    hangiIc: "Quel vault importer ?",
    hangiDis: "Vers quel dossier ?",
    baskaKlasor: "Choisir un autre dossier",
    bakiliyor: "Lecture du dossier",
    yeniYok: "Il n'y a rien de nouveau à copier.",
    notlar: "Notes",
    ekler: "Pièces jointes",
    klasorler: "Nouveaux dossiers",
    boyut: "Taille",
    ayni: "Déjà identiques, non copiés",
    yanina: "Nom déjà pris par un autre fichier",
    yaninaAciklama: "Les deux restent ; (2) est ajouté au nom de la copie.",
    sirli: "Avec une clé ou un mot de passe",
    sirliAciklama: "Non copié, reste à sa place.",
    kalan: "Impossible à copier",
    kalanAciklama:
      "Un lien, un nom que tous les ordinateurs n'ouvrent pas ou un fichier illisible.",
    ayniKlasor:
      "Si tu ne veux pas de copie, choisis le dossier Obsidian dans Emplacement ; les deux applications utilisent alors les mêmes notes.",
    ajanOkur: "Un agent qui travaille dans le dossier choisi peut lire ces copies.",
    aktar: "Copier",
    aktariliyor: "Copie en cours",
    bitti: "Copié",
    kapat: "Fermer",
    olmaz:
      "Ce dossier ne convient pas. Le vault lui-même, un dossier qu'il contient ou qui le contient, ton dossier personnel et le dossier de données de Phoenix ne peuvent pas être choisis.",
  },

  izin: {
    yazmak: (ajan) => `${ajan} veut écrire une note dans le vault`,
    kapsam: "l’écriture dans le vault",
    metin: "Note à écrire",
  },
};
