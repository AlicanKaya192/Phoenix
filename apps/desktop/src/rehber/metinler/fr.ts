import type { RehberMetinleri } from "./tr";

export const fr: RehberMetinleri = {
  baslik: "Découvrir Phoenix",
  bolumler: "Sections",
  kapat: "Fermer la présentation",
  geri: "Retour",
  ileri: "Suivant",
  basla: "Commencer",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "Vos agents",
    baslik: "Fonctionne avec votre propre compte",
    metin:
      "Phoenix réunit dans une seule fenêtre Claude, Codex et Gemini installés sur votre ordinateur. Vous vous connectez avec votre propre abonnement ; Phoenix ne voit jamais votre mot de passe. Il suffit d’en connecter un pour commencer. Depuis le menu, vous pouvez importer vos anciennes discussions de Claude Code, Codex, Antigravity et ChatGPT et les poursuivre ici.",
    dugme: "Ouvrir vos comptes",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} et ${kod}`,
    baslik: (sohbet, kod) => `${sohbet} pour les questions, ${kod} pour les projets`,
    metin: (sohbet, kod) =>
      `Les deux icônes en haut à gauche changent de côté. Dans ${sohbet}, vous posez des questions et faites préparer des textes et des fichiers. Dans ${kod}, vous choisissez un dossier et l’agent travaille avec les fichiers qu’il contient. Si Blender, Unity ou Unreal Engine est sur votre ordinateur, l’agent peut aussi travailler dans ce programme.`,
    sohbetOrnekleri: ["Simplifie ce texte", "Prépare un tableau de budget mensuel"],
    kodOrnekleri: ["Trouve pourquoi les tests échouent et corrige", "Refais la page de connexion"],
  },
  izin: {
    ad: "Autorisations",
    baslik: "Vous êtes consulté avant toute action importante",
    metin:
      "Quand un agent veut exécuter une commande, une carte comme celle-ci apparaît. Vous pouvez l’autoriser une fois, demander à ne plus être consulté pour la même chose, ou refuser. Les commandes qui suppriment des données sont soumises à chaque fois.",
    dugme: "Choisir ce qui est demandé",
  },
  ada: {
    ad: "Île",
    baslik: "Suivez le travail même quand Phoenix est en arrière-plan",
    metin:
      "L’île est la petite fenêtre en haut de l’écran. Pendant qu’un agent travaille, elle indique l’étape en cours. Passez le pointeur dessus pour voir les étapes ; si une autorisation est nécessaire, vous répondez sur place.",
    dugme: "Régler l’île",
    is: "Préparer le devoir",
    adimlar: [
      "Lire l’énoncé",
      "Rassembler les sources",
      "Rédiger les réponses",
      "Enregistrer le fichier",
    ],
  },
  sesli: {
    ad: "Parler",
    baslik: "Dites d’abord « Phoenix », puis votre demande",
    metin:
      "Le microphone n’attend que ce nom : commencez donc chaque demande par « Phoenix ». Quand l’île s’ouvre, vous avez été entendu. En dessous s’affiche le modèle avec lequel vous parlez. Vous pouvez intervenir de la même façon pendant le travail. Les fichiers de voix se téléchargent une fois, dans les réglages. Le turc et l’anglais sont prêts ; les huit autres langues se choisissent dans les réglages, et la voix chinoise se télécharge à part. Votre voix est transcrite sur cet ordinateur et n’est pas conservée.",
    tusAciklama:
      "Coupe et rétablit le micro dans tout programme. À choisir maintenant, ou plus tard dans les réglages.",
    dugme: "Activer la voix",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "Ouvre des programmes et s’en sert" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "Vous répond en quelques mots" },
      { soz: "Phoenix, switch to Opus", ne: "Change de modèle" },
      { soz: "Phoenix, have Claude write a game", ne: "Confie le travail à un autre agent" },
      { soz: "Phoenix, step back", ne: "Quitte l’écran" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Vos notes et vos chats dans votre propre dossier",
    metin:
      "Le vault est un dossier ordinaire de votre ordinateur, à activer dans les réglages. Si vous utilisez Obsidian, vous pouvez relier votre propre vault ou y copier vos notes. Au début d’un nouveau chat, on vous demande s’il faut l’y enregistrer. Les agents ne lisent vos notes que si vous l’autorisez.",
    dugme: "Régler le vault",
    klasorler: ["Chats", "Décisions", "Idées", "Projets"],
    not: "Programme du week-end",
    satirlar: ["Partir samedi matin.", "Deux options pour l’hôtel :"],
    bag: "Comparatif des hôtels",
  },
  harita: {
    ad: "Carte du vault",
    baslik: "Toutes vos notes autour du cerveau",
    metin:
      "Cette carte vous accueille à l’ouverture du vault. Les notes modifiées récemment sont près du cerveau, les plus anciennes plus loin ; chaque tranche est un dossier. Cliquez sur un nom pour ouvrir la note. Vous pouvez aussi passer aux vues par groupes et en plan.",
  },
  telefon: {
    ad: "Téléphone",
    baslik: "Continuez sur votre téléphone loin du bureau",
    metin:
      "Installez l’application Phoenix sur votre téléphone Android et associez-le à cet ordinateur. Vous lisez vos chats, écrivez à l’agent et répondez à ses demandes. Pour cela, l’ordinateur doit être allumé et sur le même réseau que le téléphone.",
    dugme: "Ajouter un téléphone",
    sohbetler: ["Budget mensuel", "Page de connexion", "Programme du week-end"],
  },
  kisayollar: {
    ad: "Raccourcis",
    baslik: "Les touches les plus utiles",
    metin:
      "Vous pouvez toutes les changer dans les réglages. Cette présentation reste dans le menu en haut à gauche ; rouvrez-la quand vous voulez.",
    dugme: "Tous les raccourcis",
    yeni: "Nouveau chat",
    ara: "Rechercher dans les chats",
    palet: "Trouver une commande par son nom",
    ayarlar: "Réglages",
  },
};
