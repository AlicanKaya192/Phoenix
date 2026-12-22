import type { SesMetinleri } from "./tr";

export const fr: SesMetinleri = {
  grup: "Sons de notification",
  durum: { acik: "activés", kapali: "désactivés" },
  aciklama: "Quand les sons sont désactivés, rien ne fait de bruit.",
  secenekler: "Options des sons",
  olaylar: {
    onay: "En attente d’autorisation",
    bitti: "Terminé",
    hata: "Erreur",
    mesaj: "Message entre agents",
  },
  sesler: {
    "kisa-can": "Cloche brève",
    yumusak: "Doux",
    "iki-vurus": "Deux coups",
    yok: "Aucun",
  },
  dinle: (olay) => `Écouter : ${olay}`,
  ozelZil: "Son personnel",
  ozelZilAciklama:
    "Seulement un fichier audio choisi sur cet ordinateur. Ni adresse ni téléchargement.",
  dosyaSec: "Choisir un fichier",
  duzey: "Volume",
  sorunlar: {
    missing: "Le fichier choisi n’est plus là.",
    unreadable: "Le fichier est abîmé ou illisible.",
    too_large: "Le fichier est trop gros ; 2 Mo au maximum.",
    unsupported: "Seuls les fichiers WAV et MP3 sont lus.",
    failed: "Phoenix n’a pas pu accéder au fichier.",
  },
  hazirDonuldu: "Un son intégré est joué à la place.",
};
