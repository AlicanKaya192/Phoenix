import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("fr");
const adet = (sayi: number, tek: string) => `${s(sayi)} ${sayi < 2 ? tek : `${tek}s`}`;
const komut = (sayi: number) => adet(sayi, "commande");
const beceri = (sayi: number) => adet(sayi, "compétence");

export const fr: BeceriMetinleri = {
  kutuphane: "Bibliothèque",
  komutlar: "Commandes",
  beceriler: "Compétences",
  gosterilen: "Type affiché",
  komut: "Commande",
  beceri: "Compétence",
  kaynak: "Source",
  kapsam: "Portée",
  kullanici: "Utilisateur",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Chercher dans les commandes et compétences",
  araIpucu: "Nom, description ou chemin",

  tarama: "Dossiers parcourus",
  saltOkur: "Le parcours ne fait que lire ; il ne modifie aucun fichier.",
  sonTarama: (zaman) => `Dernier parcours : ${zaman}`,
  yenidenTara: "Parcourir à nouveau",
  bakiliyor: "Parcours des dossiers…",
  projeler: "Les dossiers de projet sont ceux des projets qui ont une discussion dans Phoenix.",
  yalnizcaYerel:
    "Les commandes et compétences viennent uniquement des fichiers de cet ordinateur. Il n’y a ni téléchargement ni place de marché.",
  kisaltildi:
    "La liste est raccourcie : les dossiers contiennent plus de fichiers que Phoenix n’en regarde.",
  bos: "Aucune commande ni compétence trouvée",
  bosAciklama:
    "Claude Code, Codex et Gemini les lisent dans leurs propres dossiers : .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills et, dans un projet, .agents/skills. Mets-y un fichier et il apparaîtra ici.",
  komutYok: "Aucune commande.",
  beceriYok: "Aucune compétence.",
  sonucYok: (aranan) => `Rien ne correspond à « ${aranan} ».`,

  sorun: {
    link: "Un lien vers un autre endroit ; Phoenix ne suit pas les liens.",
    too_large: "Trop volumineux pour être ouvert ici.",
    not_text: "Illisible en tant que texte.",
    unreadable: "Illisible. Tu n’as peut-être pas la permission pour ce fichier.",
    gone: "Il n’est plus là. Parcours à nouveau les dossiers.",
    read_only: "Marqué en lecture seule ; il ne peut pas être modifié.",
    unwritable:
      "L’écriture a échoué ou l’ancien texte n’a pas pu être conservé ; le fichier n’a pas changé.",
  },
  taranamadi: "Impossible de lire les dossiers",
  acilamadi: "Impossible d’ouvrir le fichier",
  farkAlinamadi: "Impossible d’afficher la différence",
  kaydedilemedi: "Non enregistré",

  yerelDosya: "fichier local uniquement",
  metni: (ad) => `Texte de ${ad}`,
  farkiGor: "Voir la différence",
  fark: "Différence avant l’enregistrement",
  farkEksik: (sayi) =>
    `${adet(sayi, "ligne")} de la différence ${sayi < 2 ? "n’est pas affichée" : "ne sont pas affichées"}.`,
  sirVar: (satir) =>
    `La ligne ${s(satir)} contient ce qui ressemble à une clé ou à un mot de passe. Les agents lisent ce fichier ; si cela n’a pas à s’y trouver, retire-le avant d’enregistrer.`,
  kaydet: "Enregistrer",
  iptal: "Annuler",
  kaydedilmedi: "Des modifications ne sont pas enregistrées.",
  birak: "Abandonner les modifications",
  duzenlemeyeDon: "Continuer à modifier",
  kaydedildi: "Enregistré. L’ancien texte est conservé ici :",
  degisti: "Le fichier a changé entre-temps sur le disque",
  degistiNeden: "Rien n’a été enregistré ; ton texte est toujours là.",
  yeniHaliyleKarsilastir: "Comparer avec la nouvelle version",
};
