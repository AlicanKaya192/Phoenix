import type { CamMetinleri } from "./tr";

export const fr: CamMetinleri = {
  grup: "Arrière-plan et verre",
  anahtar: "Image d’arrière-plan et verre",
  anahtarAciklama:
    "Place une image derrière la fenêtre ; la discussion et la barre latérale deviennent du verre dépoli. Désactivé par défaut.",
  saydamlikAzaltilmis:
    "Le verre n’est pas appliqué pour l’instant, car votre système est réglé pour réduire la transparence.",
  onizleme: "Aperçu",
  ornek: {
    oturumlar: "Sessions",
    seciliOturum: "Bouton retour dans la leçon",
    ikinciOturum: "Schéma en direct : leçons SQL",
    ucuncuOturum: "Brouillon du CHANGELOG 2.1.1",
    anaMetin: "Voici le texte principal sur le verre",
    ikincilMetin: "Texte secondaire : heures, astuces et lignes d’état",
    opak: "Code, différences et demandes d’accord restent opaques",
    yaz: "Écrire à Phoenix",
  },
  okunurluk: "Lisibilité",
  okunurlukNotu: "à l’endroit le plus difficile de l’image choisie",
  anaMetin: "Texte principal",
  ikincilMetin: "Texte secondaire",
  esik: (oran: string) =>
    `Il faut au moins ${oran} (WCAG AA) ; la couverture minimale en est déduite.`,
  gorsel: "Image",
  gorselNotu: "depuis votre ordinateur ; jamais envoyée sur Internet",
  manzaralar: { "kor-vadisi": "Vallée des braises", "ogle-yaylasi": "Prairie de midi" },
  dosyadanSec: "Choisir un fichier",
  bulunamadi: (dosya: string) => `${dosya} introuvable`,
  acilamadi: (dosya: string) => `Impossible d’ouvrir ${dosya}`,
  ortuCekildi: {
    karsit: "Cette image a des zones très claires et très sombres.",
    diger: "Cette image demande une couverture plus forte.",
    sonuc: (taban: string) =>
      `Sous ${taban} de couverture, le texte secondaire devient illisible ; la couverture minimale a été relevée et la couverture ramenée à cette valeur.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "Le fichier choisi n’est plus à sa place.", aciklama: "" },
    unreadable: {
      baslik: "Impossible d’ouvrir l’image.",
      aciklama: "Le fichier est abîmé ou illisible.",
    },
    too_large: {
      baslik: "L’image est trop grande.",
      aciklama: "La limite est de 20 Mo et 64 mégapixels.",
    },
    unsupported: {
      baslik: "Ce fichier ne peut pas être utilisé.",
      aciklama: "Seules les images PNG, JPEG et WebP s’ouvrent.",
    },
    failed: {
      baslik: "Impossible de charger l’image.",
      aciklama: "Phoenix n’a pas pu accéder au fichier.",
    },
  },
  hazirDonuldu: "Une image fournie est affichée à la place.",
  yenidenSec: "Choisir à nouveau",
  ortu: "Couverture",
  ortuNotu: "une valeur basse montre davantage l’image",
  taban: (yuzde: string) => `minimum ${yuzde}`,
  bulaniklik: "Flou",
  camNerede: "Où est le verre",
  yer: { hepsi: "Discussion et barre latérale", kenar: "Barre latérale seulement" },
  dip: "Le code, les différences, les demandes d’accord et la zone de message restent toujours opaques. La couverture minimale est calculée d’après les parties la plus claire et la plus sombre de l’image choisie ; on ne peut pas descendre en dessous.",
};
