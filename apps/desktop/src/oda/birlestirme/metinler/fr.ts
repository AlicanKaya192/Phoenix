import type { BirlestirmeMetinleri } from "./tr";

const branches = (n: number) => (n <= 1 ? `${n} branche` : `${n} branches`);

export const fr: BirlestirmeMetinleri = {
  bolum: "Partie de l'onglet Fichiers",
  degisiklikler: "Modifications",
  baslik: "File de fusion",
  alt: "essaie les branches ensemble",

  hazirDal: (n) => `${branches(n)} à fusionner`,
  kuyruktaDal: (n) => `${branches(n)} dans la file`,
  kuyrukKapali: "file désactivée",
  test: "test :",
  bulunanaKadar: (hedef) => `${hedef} ne change pas tant que la branche fautive n'est pas trouvée`,
  onayindaDegisir: (hedef) => `${hedef} ne change qu'avec votre accord`,
  onayBekliyor: (hedef) => `${hedef} attend votre accord`,

  acik: "Activée",
  kapali: "Désactivée",
  politika: "La politique désactive la file de fusion.",
  seninKomutun: "la commande que vous avez écrite",
  enCok: (dakika) => `${dakika} min au plus`,
  degistir: "Modifier",
  dene: "Essayer",
  durdur: "Arrêter",
  durduruluyor: "Arrêt en cours…",

  dal: "Branche",
  ajan: "Agent",
  deneme: "Essai",
  durum: "État",
  durumlar: {
    ready: "prête",
    waiting: "en attente",
    trying: "à l'essai",
    passed: "réussie",
    culprit: "cause l'échec",
    conflicted: "en conflit",
    not_together: "échoue avec d'autres",
    nothing: "rien de nouveau",
    missing: "branche introuvable",
  },
  kuyrugaKoy: "Ajouter à la file",
  kuyrugaKoyDal: (dal) => `Ajouter à la file : ${dal}`,
  cikar: "Retirer",
  cikarDal: (dal) => `Retirer de la file : ${dal}`,
  hedefleCakisan: (hedef) => `Fichiers en conflit avec ${hedef} :`,
  oncekilerleCakisan: "Fichiers en conflit avec des branches précédentes de la file :",
  ortakGecmisYok: (hedef) =>
    `Cette branche n'a aucun historique commun avec ${hedef} ; elle ne peut pas être fusionnée.`,
  cakismaNotu: "Un conflit n'est jamais résolu tout seul.",
  dalYok: "Aucune autre branche n'a de commits absents de la branche principale.",
  dahaVar: (n) => `et ${n} de plus`,
  kapaliNotu: "Tant que la file est désactivée, les branches se fusionnent à la main.",
  bosNotu: "La file est vide. Ajoutez les branches que vous voulez essayer.",

  agac: (no) => `Essai ${no} · un lot qui échoue est coupé en deux`,
  dalSayisi: branches,
  tekBasina: (hedef) => `${hedef} seule`,
  sonDeneme: "dernier essai",
  sonuclar: {
    running: "en cours",
    passed: "réussi",
    failed: "échoué",
    timed_out: "temps écoulé",
    stopped: "arrêté",
    interrupted: "interrompu",
    not_started: "impossible à lancer",
  },
  bulgular: {
    split: "coupé en deux",
    culprit: "branche fautive",
    not_together: "échoue ensemble",
  },
  sure: (saniye) => `${saniye} s`,

  cikti: (ad) => `Sortie du test · ${ad}`,
  ciktiYok: "La commande n'a rien écrit.",
  ciktiKesik: "Seule la fin de la sortie est affichée.",
  bolundu: (ad) => `On ne sait pas encore quelle branche est en cause ; ${ad} a été coupé en deux.`,
  suclu: (dal) => `${dal} échoue aussi seule ; elle a été retirée de la file.`,
  birlikte:
    "Les branches réussissent une par une mais échouent ensemble. Aucune n'est accusée seule ; retirez-en une et réessayez.",

  anaDal: "Branche principale",
  degismedi: "inchangée",
  araniyor: "inchangée · recherche de la branche fautive",
  onayBekleniyor: "attend votre accord",
  birlesti: "fusionnée",
  sonBirlestirme: (an) => `dernière fusion : ${an}`,
  oncekiCommit: (commit) => `Le commit précédent : ${commit}`,
  anaDalNotu:
    "Toute fusion qui écrit dans la branche principale demande votre accord. Vous fournissez la commande de test.",
  incele: "Vérifier et fusionner",
  bitisler: {
    nothing_left: "Il ne reste aucune branche à fusionner.",
    target_fails:
      "La commande échoue aussi sans les branches ; aucune n'est donc accusée. Corrigez d'abord la commande ou la branche principale.",
    stopped: "L'essai a été arrêté.",
    interrupted:
      "L'essai a été interrompu par la fermeture de Phoenix. Il ne reprend pas tout seul ; réessayez.",
    broken: "L'essai n'a pas pu avoir lieu : git ou la commande n'a pas pu être lancé.",
  },
  eskidi:
    "La branche principale ou une branche a avancé ; cet essai ne peut plus être approuvé. Réessayez.",
  kalanKlasorler:
    "Dossiers d'essai non supprimés. Ils contiennent quelque chose qui n'existe nulle part ailleurs :",

  okunuyor: "Lecture de la file…",
  okunamadi: "La file n'a pas pu être lue. Phoenix réessaie dans quelques secondes.",
  projeYok: "Choisissez d'abord un dossier de projet pour utiliser la file de fusion.",
  depoDegil:
    "Ce dossier n'est pas un dépôt git avec un commit. La file de fusion ne fonctionne pas ici.",

  kur: {
    ac: "Activer la file de fusion",
    ayarla: "Régler la file de fusion",
    aciklama:
      "La file fusionne les branches en attente dans un dossier à part de Phoenix et y lance la commande de test. Votre accord est de nouveau demandé avant toute écriture dans la branche principale.",
    uyari: "La commande exécute sur cet ordinateur, avec vos droits, le code écrit par les agents.",
    komut: "Commande de test",
    komutNotu:
      "Vous écrivez la commande ; la file ne la modifie pas et ne la devine pas. Chaque essai part d'un dossier propre : si une installation est nécessaire, ajoutez-la à la commande.",
    sure: "Durée maximale, en minutes",
    anaDal: "Branche principale",
    bunuKullan: (dal) => `Utiliser plutôt : ${dal}`,
    dalsiz:
      "Aucune branche n'est ouverte dans le dossier du projet. Ouvrez d'abord votre branche principale.",
    onay: "Activer",
    kaydet: "Enregistrer",
  },
  onay: {
    baslik: "Fusionner dans la branche principale ?",
    ozet: (hedef, n) => `${hedef} ← ${branches(n)}`,
    gecti: (komut) => `${komut} réussi`,
    simdiki: (hedef, commit) => `${hedef} est maintenant au commit ${commit}.`,
    cikarildi: (dal) => `${dal} n'en fait pas partie.`,
    onaylamazsan: (hedef) =>
      `Sans votre accord, ${hedef} reste inchangée. Aucune branche n'est supprimée.`,
    birlestir: "Fusionner",
    birlestiriliyor: "Fusion en cours…",
  },
  iptal: "Annuler",
  kapat: "Fermer",

  redler: {
    locked_by_policy: "Le fichier de politique de cet ordinateur n'autorise pas la file de fusion.",
    not_a_repository: "Ce dossier n'est pas un dépôt git.",
    off: "La file de fusion est désactivée.",
    invalid_command:
      "La commande doit tenir sur une ligne de 1 000 caractères au plus, ne pas être vide et ne contenir aucun caractère invisible.",
    invalid_limit: "La durée doit être comprise entre 1 et 240 minutes.",
    unknown_branch: "Cette branche n'existe plus ou ne peut pas être ajoutée à la file.",
    empty: "La file est vide.",
    full: "La file est pleine ; elle accepte 20 branches au plus.",
    running: "Impossible pendant un essai. Arrêtez-le d'abord.",
    not_what_was_seen: "Ce que vous avez vu a changé ; rien n'a été fait. Regardez de nouveau.",
    moved:
      "La branche principale ou une branche a avancé ; l'accord n'est plus valable. Réessayez.",
    unfinished:
      "Une fusion ou un rebase n'est pas terminé dans le dossier du projet. Terminez-le ou annulez-le d'abord.",
    agent_working: "Un agent travaille dans le dossier du projet. Réessayez à la fin de son tour.",
  },
  kaydedilmemis: (n) =>
    n <= 1
      ? `Non fusionné : le dossier du projet a ${n} fichier non enregistré. Validez-le ou déplacez-le d'abord :`
      : `Non fusionné : le dossier du projet a ${n} fichiers non enregistrés. Validez-les ou déplacez-les d'abord :`,
  baskaYerde: (yol) =>
    `Non fusionné : la branche principale est ouverte dans un autre dossier : ${yol}`,
  yapilamadi: (neden) => `Impossible : ${neden}`,

  denetim: (n) =>
    n === 0
      ? "File de fusion désactivée"
      : n === 1
        ? "File de fusion activée dans 1 projet"
        : `File de fusion activée dans ${n} projets`,
};
