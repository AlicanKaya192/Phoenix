import type { PolitikaMetinleri } from "./tr";

export const fr: PolitikaMetinleri = {
  etkin: "Un fichier de politique est en vigueur",
  etkinAciklama:
    "Les réglages verrouillés ne peuvent être assouplis ni dans la fenêtre, ni par un agent, ni depuis un téléphone.",
  okunamadi: "Le fichier de politique n'a pas pu être lu",
  okunamadiAciklama:
    "Phoenix s'est ouvert avec les valeurs les plus strictes. Ces réglages restent verrouillés jusqu'à la correction du fichier.",
  yenidenOku: "Relire",
  satir: (sayi) => `ligne ${sayi}`,
  sorunlar: {
    place_unknown: "le système n'a pas indiqué l'emplacement du fichier",
    not_a_file: "il y a ici un dossier ou un lien, pas un fichier",
    too_large: "le fichier est trop grand",
    unreadable: "le système n'a pas autorisé la lecture du fichier",
    not_text: "le fichier n'est pas du texte UTF-8",
    syntax: "le JSON est mal écrit",
    version_unknown: "le numéro de version manque ou est inconnu",
    key_unknown: "une clé inconnue",
    key_repeated: "la même clé est écrite deux fois",
    value_unknown: "une valeur inconnue",
  },

  enSiki: "La valeur la plus stricte.",
  enYuksekMod: (ad) => `La politique ne va pas au-delà de « ${ad} ».`,
  enCok: (ad) => `La politique autorise au plus « ${ad} ».`,
  izinVermez: (ad) => `La politique n'autorise pas « ${ad} ».`,
  yalnizBunlar: "La politique n'autorise que ces fournisseurs.",
  hicbiri: "La politique n'autorise aucun fournisseur.",
  kapatir: {
    mcp: "La politique désactive les serveurs MCP.",
    tasima: "La politique ne laisse aucun autre agent continuer une discussion.",
    vault: "La politique ferme le vault aux agents.",
    kayit: "La politique désactive l'enregistrement des autorisations.",
    yerel: "La politique n'autorise pas les modèles locaux.",
    uzak: "La politique désactive l'accès à distance.",
    tetikleyici: "La politique désactive les déclencheurs.",
    rutin: "La politique désactive les routines.",
    eklenti: "La politique désactive les extensions.",
    bilgisayar: "La politique désactive l’utilisation de l’ordinateur.",
  },
  izinVerir: "La politique l'autorise.",
  izinVerirMcp: "La politique les autorise ; seuls les serveurs approuvés fonctionnent.",

  izinliSaglayicilar: "Fournisseurs autorisés",
  yuzeyler: "Ce que couvre la politique",
  uzakErisim: "Accès à distance",
  rutinler: "Tâches régulières",
  sohbetTasima: "Continuer avec un autre agent",
  vaultAjanlara: "Ouverture du vault aux agents",
  not: "Seule la personne qui modifie le fichier peut changer la politique. Phoenix n'y écrit pas et refuse les appels des agents qui le nomment.",

  ajanDurumu: "non autorisé par la politique",
  ajanBaslik: (urun) => `${urun} ne peut pas être utilisé`,
  ajanAciklama: "Le fichier de politique de cet ordinateur n'autorise pas ce fournisseur.",
  reddedildi: "Le fichier de politique de cet ordinateur ne l'autorise pas.",

  denetim: {
    yok: "Il n'y a pas de fichier de politique",
    yokAyrinti: "vous seul décidez des réglages",
    etkinAyrinti: "il limite la portée des réglages",
    bozukAyrinti: "les valeurs les plus strictes s'appliquent",
    korunuyor: "Ce compte ne peut pas modifier le fichier de politique",
    korunmuyor: "Ce compte peut modifier le fichier de politique",
    korunmuyorAyrinti:
      "les agents utilisent aussi ce compte ; Phoenix ne voit pas un chemin dissimulé, seule l'autorisation du système protège vraiment le fichier",
    bakilamadi: "L'autorisation du fichier de politique n'a pas pu être vérifiée",
  },
};
