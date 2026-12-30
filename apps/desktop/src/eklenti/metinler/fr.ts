import type { EklentiMetinleri } from "./tr";

export const fr: EklentiMetinleri = {
  baslik: "Extensions installées",
  ozet: (sayi, acik) =>
    `${sayi} ${sayi > 1 ? "extensions" : "extension"} · ${acik} ${acik > 1 ? "activées" : "activée"}`,
  denetim: (sayi) => (sayi === 0 ? "Aucun plugin activé" : `Plugins activés : ${sayi}`),
  okunuyor: "Lecture des extensions…",
  okunamadi: "Les extensions n'ont pas pu être lues.",
  yenidenDene: "Réessayer",
  olmadi: "Phoenix n'a pas pu le faire. Réessayez.",
  mcpyeGit: "Serveurs MCP et comptes",
  klasordenKur: "Installer depuis un dossier",
  bos: "Aucune extension installée",
  bosAciklama:
    "Une extension est un petit programme que vous installez depuis un dossier de votre ordinateur : elle fait quelque chose quand un travail est fini, ou donne des outils aux agents.",
  not: "Une extension est un programme à part ; son code ne s'exécute pas dans Phoenix. Quand un agent appelle un de ses outils, la question vous est posée comme d'habitude.",
  kaynak:
    "Une extension s'installe seulement depuis un dossier de cet ordinateur ; Phoenix n'en télécharge aucune. Elle arrive désactivée.",
  dosya: "Fichier de description",
  ad: "Nom",
  surum: "Version",
  yayimci: "Auteur",
  dosyaSayisi: "Fichiers",
  dinler: "Écoute",
  arac: "Outils",
  yazan: (kim) => `Par ${kim}`,
  secenekler: (ad) => `${ad} : options`,
  izinleriDegistir: "Modifier les autorisations",
  degerleriGir: "Saisir les valeurs",
  kaldir: "Retirer",
  ajan: {
    ad: "Agent d'extension",
    urun: "Agents des extensions",
    baslik: "Agent",
    sormayabilir: "peut agir sans demander",
    aciklama:
      "L'agent apporté est le programme de quelqu'un d'autre : il peut modifier des fichiers et lancer des commandes sans demander. Phoenix vous demande seulement ce qu'il demande et montre dans la discussion ce qu'il fait.",
    kapali:
      "L'extension qui apporte l'agent de cette discussion est désactivée ou retirée. Activez-la et la discussion reprend.",
  },
  istekler: "Ce qu'elle demande",
  istek: {
    olay: (olaylar) => `Est prévenue : ${olaylar}`,
    okur: "Lire ce qui est écrit dans les discussions",
    yazar: "Écrire des messages dans les discussions",
    arac: "Donner des outils aux agents",
    ajan: "Apporter son propre agent",
    site: (site) => `Internet : ${site}`,
    deger: (ad) => `Valeur : ${ad}`,
  },
  olaylar: {
    session_started: "discussion commencée",
    turn_started: "agent au travail",
    waiting_for_you: "attend votre réponse",
    turn_finished: "travail fini",
    turn_failed: "travail interrompu",
    session_ended: "discussion fermée",
  },
  izinYok: "non autorisé",
  zorlanamaz: "non garanti",
  zorlanamazAciklama:
    "Une ligne marquée « non garanti » n'est que la parole de l'extension ; Phoenix ne peut pas contrôler où le programme va sur Internet.",
  durum: {
    off: "désactivée",
    ready: "activée",
    running: "en marche",
    ended: "terminée",
    not_started: "non démarrée",
    wrote_too_often: "arrêtée",
    changed: "fichier modifié",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null
        ? "Le programme s'est fermé de lui-même."
        : `Le programme s'est fermé de lui-même (code ${kod}).`,
    not_started:
      "Le programme n'a pas pu démarrer. Un programme dont il a besoin n'est peut-être pas installé sur cet ordinateur.",
    wrote_too_often: "Elle a été arrêtée car elle a écrit plus de 60 messages en une heure.",
    changed: (dosya) =>
      `Le fichier « ${dosya} » a changé depuis l'installation. Si vous lui faites confiance, réinstallez-la depuis son dossier.`,
  },
  yenidenBaslat: "Redémarrer",
  kur: {
    baslik: "Installer une extension depuis un dossier",
    klasor: "Dossier",
    sec: "Choisir un dossier",
    baska: "Autre dossier",
    okunuyor: "Lecture du dossier…",
    yerine: (eski) =>
      `Elle remplace la version ${eski} ; ses autorisations vous seront redemandées.`,
    kapaliGelir: "Elle arrive désactivée ; vous choisissez ce qu'elle peut faire en l'activant.",
    kur: "Installer",
  },
  ac: {
    baslik: (ad) => `Activer ${ad}`,
    risk: "Ce programme s'exécute sur votre ordinateur avec vos droits : il peut lire vos fichiers et aller sur Internet. Ne l'activez pas si vous ne faites pas confiance à son auteur.",
    izinler: "Ce qu'elle peut faire",
    okur: "Lire ce qui est écrit dans les discussions",
    okurAciklama: "Elle voit vos messages et les réponses des agents dans toutes les discussions.",
    yazar: "Écrire des messages dans les discussions",
    yazarAciklama:
      "Un message qu'elle écrit met l'agent au travail et commence par le nom de l'extension. L'agent suit vos réglages d'autorisation.",
    ac: "Activer",
    kaydet: "Enregistrer",
  },
  deger: {
    baslik: (ad) => `${ad} : valeurs`,
    aciklama: "Elles restent dans le trousseau du système et ne sont données qu'à cette extension.",
    kayitli: "enregistrée",
    yok: "non saisie",
    kaydet: "Enregistrer",
  },
  kaldirma: {
    baslik: (ad) => `Retirer ${ad} ?`,
    ne: "Sa copie dans Phoenix, ses autorisations et ses valeurs enregistrées sont supprimées. Le dossier d'où vous l'avez installée n'est pas touché.",
    kaldir: "Retirer",
  },
  ret: {
    unknown: "Cette extension n'est plus dans la liste.",
    folder_unreadable: "Le dossier n'a pas pu être lu.",
    no_plugin_file:
      "Ce dossier n'a pas de fichier phoenix-eklenti.json ; ce n'est pas une extension Phoenix.",
    made_for_newer: "Cette extension est écrite pour un Phoenix plus récent.",
    id_invalid:
      "L'identifiant de l'extension ne convient pas : lettres, chiffres, - et _ sont permis, et il ne peut pas commencer par « phoenix ».",
    name_taken: "Vous avez un serveur MCP du même nom. Renommez-le d'abord.",
    asks_nothing: "Cette extension ne fait rien : elle n'a ni écoute, ni outils, ni agent.",
    too_large:
      "Le dossier est trop grand : 500 Mo et 20 000 fichiers au plus peuvent être installés.",
    secret_in_text:
      "Un mot de passe ou une clé est écrit en clair dans le fichier de description. Son auteur doit le mettre dans la liste « secrets ».",
    not_what_was_seen: "Le dossier a changé depuis que vous l'avez regardé. Regardez-le à nouveau.",
    vault_failed: "Le trousseau du système n'a pas accepté la valeur.",
    copy_failed:
      "Les fichiers n'ont pas pu être copiés. Vérifiez qu'il reste de la place sur le disque.",
  },
  retAyrinti: {
    file_not_understood: (neden) => `Le fichier de description n'a pas été compris : ${neden}`,
    command_invalid: (komut) => `Le programme qu'elle lance est introuvable : ${komut}`,
    value_name_invalid: (ad) => `La valeur ne convient pas : ${ad}`,
    link_inside: (dosya) =>
      `Le dossier contient un lien qui mène ailleurs : ${dosya}. Un tel dossier ne s'installe pas.`,
    changed: (dosya) =>
      `Le fichier « ${dosya} » a changé depuis l'installation. Réinstallez l'extension depuis son dossier.`,
    value_missing: (ad) => `Saisissez d'abord la valeur ${ad}.`,
  },
};
