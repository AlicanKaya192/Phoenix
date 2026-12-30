import type { HakkindaMetinleri } from "./tr";

export const fr: HakkindaMetinleri = {
  ne: "Fait tourner Claude, Codex et Gemini dans une seule fenêtre, avec votre propre compte.",
  kopyala: "Copier les informations de version",
  kopyalandi: "Copié",
  kopyalanamadi: "La copie a échoué",
  giden: "Ce qui part sur Internet",
  gidenler: {
    phoenix: {
      ad: "Phoenix lui-même",
      aciklama:
        "N’envoie ni données d’utilisation ni rapports de plantage. Aucun serveur Phoenix ne collecte vos données.",
    },
    surum: {
      ad: "Recherche de mises à jour",
      aciklama:
        "Demande à github.com s’il existe une nouvelle version et n’envoie rien sur vous. Se désactive sur cette page.",
    },
    ajan: {
      ad: "Ce que vous écrivez à un agent",
      aciklama:
        "Votre message, les fichiers joints et ce que l’agent lit partent vers le service de l’agent choisi : Anthropic pour Claude, OpenAI pour Codex, Google pour Gemini. Avec un modèle installé sur cet ordinateur, rien de tout cela n’en sort.",
    },
    ses: {
      ad: "Votre voix",
      aciklama:
        "Transcrite sur cet ordinateur ; aucun enregistrement n’est conservé. Le texte part comme un message que vous auriez tapé pour l’agent.",
    },
    hava: {
      ad: "Météo",
      aciklama:
        "Quand vous la demandez à voix haute, le nom et la position de la ville ainsi que le jour partent vers open-meteo.com.",
    },
    model: {
      ad: "Modèles vocaux",
      aciklama:
        "Récupérés sur huggingface.co quand vous les téléchargez. Ils fonctionnent ensuite sans Internet.",
    },
    beceri: {
      ad: "Recherche de compétences",
      aciklama: "Si vous en cherchez sur GitHub, les mots saisis partent vers github.com.",
    },
    telegram: {
      ad: "Telegram",
      aciklama:
        "Si vous le connectez, vos échanges avec votre bot passent par Telegram. Il est désactivé au départ.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "Si vous l’activez, votre profil montre que vous utilisez Phoenix et combien d’agents travaillent. Ni les noms de projets ni les messages ne sont envoyés.",
    },
    telefon: {
      ad: "Votre téléphone",
      aciklama:
        "Se connecte directement à cet ordinateur sur le même réseau, sans serveur intermédiaire.",
    },
  },
  parcalar: "Voix et météo",
  parcalarNot:
    "Les modèles vocaux sont livrés avec le grand programme d’installation ; avec le petit, ils sont téléchargés à votre demande.",
  whisper: "Transcrit ce que vous dites.",
  supertonic:
    "La voix de Phoenix. Produite par une IA, elle ne peut pas être présentée comme celle d’une personne réelle.",
  ema: "La voix féminine turque. Conçue par une IA, elle n’appartient à aucune personne réelle.",
  hava_verisi: "Données météo.",
  sayfasi: (ad) => `Ouvrir la page de ${ad}`,
  lisanslar: "Licences",
  kaynakAciklama: "Ouvre la page GitHub de Phoenix.",
  paketAciklama: (sayi) => `Les ${sayi} paquets inclus et le code repris d’autres projets.`,
  paketler: (sayi) => `Paquets (${sayi})`,
  alinan: "Code repris",
  ara: "Rechercher un paquet ou une licence",
  paketYok: "Aucun paquet de ce nom.",
  kapat: "Fermer",
};
