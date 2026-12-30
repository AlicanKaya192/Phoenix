import type { GuvenlikMetinleri } from "./tr";

function adet(sayi: number, tekil: string, cogul: string): string {
  return `${sayi} ${sayi < 2 ? tekil : cogul}`;
}

export const fr: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "Fermé aux agents",
    aciklama:
      "Tout ceci est fermé au départ. Même une fois ouvert, l'agent vous demande à chaque fois.",
    soru: "Ouvrir ceci aux agents ?",
    ac: "Ouvrir",
    acikDurumu: "ouvert aux agents",
    turler: {
      terminals: {
        ad: "Terminaux",
        acarsa: "L'agent peut y lancer des commandes sans être retenu par vos règles de commande.",
      },
      file_explorer: {
        ad: "Explorateur de fichiers",
        acarsa:
          "L'agent peut y ouvrir, déplacer et supprimer n'importe quel fichier de votre ordinateur.",
      },
      system_settings: {
        ad: "Réglages du système",
        acarsa:
          "L'agent peut modifier les réglages de Windows, le registre et le Gestionnaire des tâches, et voir ce que Windows vous demande.",
      },
      password_managers: {
        ad: "Gestionnaires de mots de passe",
        acarsa: "L'agent peut lire les mots de passe affichés à l'écran.",
      },
      other_agents: {
        ad: "Autres applis d'IA",
        acarsa: "L'agent peut y donner une autorisation à un agent à votre place.",
      },
      phoenix: {
        ad: "Phoenix lui-même",
        acarsa:
          "L'agent peut approuver ses propres cartes d'autorisation et abîmer les réglages et les chats de Phoenix.",
      },
      sign_in_files: {
        ad: "Fichiers de connexion des agents",
        acarsa: "L'agent peut lire les identifiants de vos comptes Claude, Codex et Gemini.",
      },
      password_fields: {
        ad: "Champs de mot de passe",
        acarsa:
          "L'agent peut écrire dans les champs de mot de passe d'autres programmes. Ce qu'il écrit apparaît dans l'historique du chat.",
      },
      system_keys: {
        ad: "Raccourcis du système",
        acarsa:
          "L'agent peut passer avec Alt+Tab ou Ctrl+Maj+Échap à un programme que vous n'avez pas autorisé.",
      },
    },
  },
  yineDeSor: "Demander quand même",
  sirDosyasi: "Avant de lire des fichiers de clés et de mots de passe",
  sirDosyasiAciklama:
    "Des fichiers comme .env, .npmrc et *.pem. Si c'est désactivé, les agents les lisent sans demander et leur contenu part vers le modèle.",
  sesleZarar: "Avant de supprimer, payer ou envoyer ce que vous avez demandé à voix haute",
  sesleZararAciklama:
    "Si c'est désactivé, ce que vous demandez à voix haute est fait sur cet ordinateur sans question, même si on ne peut pas l'annuler.",
  sesleArama: "Les recherches web dans un chat vocal",
  sesleAramaAciklama:
    "Phoenix ne pose pas la question lui-même. Si c'est désactivé, un hook que vous avez ajouté au programme de l'agent ne la pose pas non plus.",
  kayitliIzinler: "Autorisations enregistrées",
  kapaliGelir: "Autorisations enregistrées · désactivées par défaut",
  kaydetmeyeIzinVer: "Permettre d’enregistrer une règle depuis la carte d’autorisation",
  kaydetmeyeIzinVerAciklama:
    "Les règles enregistrées exécutent les commandes correspondantes sans demander.",
  kayitliIzin: (sayi) => adet(sayi, "autorisation enregistrée", "autorisations enregistrées"),
  ornekNotu: "exemple : interrupteur activé",
  uygulanmiyor: "interrupteur désactivé : non appliquées pour l’instant",
  kalip: "Motif",
  arac: "Outil",
  proje: "Projet",
  sure: "Temps restant",
  kabuk: "Shell",
  saatKaldi: (saat) => `encore ${saat} h`,
  dakikaKaldi: (dakika) => `encore ${dakika} min`,
  kaldir: "Retirer",
  izniKaldir: (kalip) => `Retirer : ${kalip}`,
  kayitNotu:
    "Une autorisation enregistrée se limite à son projet, son outil et son motif, et elle expire. Elle ne contourne jamais les commandes destructrices ni les règles d’interdiction.",
  kayitlarOkunamadi: "Impossible de lire les autorisations enregistrées",
  izinKaldirilamadi: "Impossible de retirer l’autorisation",

  guvenlikDenetimi: "Contrôle de sécurité",
  henuzDenetlenmedi: "Pas encore contrôlé",
  sonDenetim: (zaman) => `Dernier contrôle : ${zaman}`,
  simdiDenetle: "Contrôler maintenant",
  denetlenemedi: "Contrôle impossible",
  madde: (sayi) => adet(sayi, "point", "points"),
  uyari: (sayi) => adet(sayi, "avertissement", "avertissements"),
  ayarGevsetildi: (sayi) => adet(sayi, "réglage assoupli", "réglages assouplis"),
  yalnizBuBilgisayar: "Le noyau n’écoute que sur 127.0.0.1",
  baskalariErisebilir: "Le noyau écoute sur une adresse que d’autres ordinateurs peuvent joindre",
  kayitSifreli: "L’historique est chiffré",
  kayitSifresiz: "L’historique n’est pas chiffré",
  kayitBakilamadi: "Impossible de vérifier si l’historique est chiffré",
  klasorKapali: "Le dossier des règles et de l’historique est fermé aux agents",
  klasorKapaliAyrinti: "les appels qui nomment ce dossier sont refusés",
  klasorAcik: "Le dossier des règles et de l’historique est ouvert aux agents",
  acik: "activées",
  kapali: "désactivées",
  yeniKurulumdaki: "comme dans une nouvelle installation",
  dahaSiki: "plus strict qu’une nouvelle installation",
  gevsetildi: "assoupli",
  baziIslemlerSorulmaz: "certaines actions s’exécutent sans demander",
  hicbirIslemSorulmaz: "aucune action n’est soumise à question",
  gecerliIzin: (sayi) => adet(sayi, "autorisation valide", "autorisations valides"),
  uygulanmayanIzin: (sayi) =>
    adet(sayi, "enregistrée, non appliquée", "enregistrées, non appliquées"),
  yedekAnahtari: "Clé des sauvegardes",
  anahtarAktarilmadi: "jamais exportée",
  anahtarAktarildi: (zaman) => `exportée : ${zaman}`,
  ayaraGit: "Aller au réglage",
  denetimNotu:
    "Le contrôle ne fait que lire ; son résultat reste sur cet écran. Un réglage est dit assoupli s’il demande moins souvent qu’une nouvelle installation.",

  tanilamaPaketi: "Paquet de diagnostic",
  tanilamaAciklama:
    "Crée un fichier pour signaler un problème. Il n’est envoyé nulle part ; relisez-le avant de le partager.",
  paketiOlustur: "Créer le paquet",
  sonBirSaat:
    "Événements de la dernière heure · uniquement type, heure, nom de l’outil, décision et indicateur d’erreur",
  surumVeAyarlar: "Versions et résumé des réglages",
  paketteYok:
    "Vos messages, les commandes, les chemins et le contenu des fichiers : absents du paquet",
  paketKaydedildi: "Paquet enregistré.",
  paketKaydedilemedi: "Impossible d’enregistrer le paquet",
};
