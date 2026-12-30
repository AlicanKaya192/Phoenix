import type { YedekMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("fr");
const adet = (sayi: number, tek: string, cok: string) => `${s(sayi)} ${sayi < 2 ? tek : cok}`;

export const fr: YedekMetinleri = {
  goruntuler: "Instantanés",
  sonYedek: (zaman) => `Dernière sauvegarde : ${zaman}`,
  yedekYok: "Aucune sauvegarde pour l’instant",
  toplam: (sayi, boyut) => `${adet(sayi, "sauvegarde", "sauvegardes")}, ${boyut}`,
  oturum: (sayi) => adet(sayi, "session", "sessions"),
  simdiYedekle: "Sauvegarder maintenant",
  yedekleniyor: "Sauvegarde en cours…",
  bakiliyor: "Lecture des sauvegardes…",
  yenidenDene: "Réessayer",
  bos: "Choisissez un dossier puis « Sauvegarder maintenant » ; les sauvegardes apparaîtront ici.",
  temiz: "propre",
  taramaTemiz: "Aucun secret trouvé",
  taranmadi: "non vérifiée",
  taramaKapaliydi: "Faite sans recherche de secrets",
  sifresiz: "non chiffrée",
  yazilmadi: "non écrite",
  yazilmadiNeden: (yer) => `Non écrite · secrets trouvés à ${adet(yer, "endroit", "endroits")}`,
  acilmiyor: "ne s’ouvre pas",
  oncekiDurum: "État avant une restauration",
  bulguyuGor: "Voir les emplacements",
  geriYukle: "Restaurer",

  hedefGrubu: "Destination de la sauvegarde",
  klasor: "Dossier",
  klasorAciklama:
    "Les sauvegardes ne sont écrites qu’ici. Phoenix ne supprime jamais les anciennes.",
  klasorYok: "Non choisi. Rien n’est écrit tant qu’aucun dossier n’est choisi.",
  klasorSec: "Choisir un dossier",
  klasoruDegistir: (yol) => `Changer de dossier : ${yol}`,
  uzakGonder: "Envoyer vers un dépôt distant",
  uzakAciklama:
    "Chaque nouvelle sauvegarde chiffrée part aussi vers le dépôt git choisi. Rien n’est jamais écrasé.",
  uzakUyari: "Si c’est activé, la sauvegarde chiffrée quitte cet ordinateur à chaque exécution.",
  depoAdresi: "Adresse du dépôt",
  depoAciklama:
    "Une adresse https:// ou SSH. Le git de cet ordinateur se connecte lui-même ; aucun mot de passe ne doit figurer ici.",
  adresiKaydet: "Enregistrer l’adresse",
  sonGonderim: (zaman: string) => `Dernier envoi : ${zaman}.`,
  adresSorunu: {
    not_an_address: "Ce n’est pas une adresse de dépôt. Format attendu : https://… ou git@…:….",
    holds_sign_in:
      "L’adresse contient un nom d’utilisateur ou un mot de passe à retirer ; git se connecte lui-même.",
  },
  gonderimSorunu: {
    off: "L’envoi est désactivé ou aucune adresse de dépôt n’est définie.",
    gone: "La sauvegarde n’est plus là.",
    unencrypted:
      "Une sauvegarde non chiffrée n’est pas envoyée. Il faut activer le chiffrement, puis sauvegarder à nouveau.",
    no_git: "Aucun git trouvé sur cet ordinateur.",
    not_taken:
      "Le dépôt n’a pas répondu ou a refusé la sauvegarde. À vérifier : l’adresse, la connexion de git et la taille maximale des fichiers du dépôt.",
  },
  gonderiliyor: "Envoi vers le dépôt…",
  gonderildi: (dal: string) => `Sauvegarde écrite et envoyée au dépôt : ${dal}`,
  gonderilemedi: "La sauvegarde est écrite mais n’a pas été envoyée",
  adresKaydedilemedi: "L’adresse du dépôt n’a pas été enregistrée",

  koruma: "Protection",
  sirTaramasi: "Recherche de secrets",
  sirAciklama:
    "Une sauvegarde contenant un secret n’est pas écrite ; vous voyez où il se trouve, pas ce qu’il dit.",
  sifreleme: "Chiffrement",
  sifrelemeAciklama:
    "Seule la clé de cet ordinateur ouvre la sauvegarde. Si c’est désactivé, toute personne qui a le fichier peut le lire.",
  baskaBilgisayar: "Restaurer sur un autre ordinateur",
  baskaAciklama:
    "Exportez la clé et gardez-la à part. La restauration demande le dossier de sauvegarde et cette clé.",
  anahtarAktar: "Exporter la clé",
  aktarildi: (zaman) => `Dernier export : ${zaman}.`,

  icerik: "Contenu d’une sauvegarde",
  girenler: "Inclus",
  girenListesi: [
    "L’historique de toutes les sessions",
    "Les réglages et les règles d’autorisation",
    "Vos agents et les règles que vous avez écrites",
  ],
  girmeyenler: "Non inclus",
  girmeyenListesi: [
    "Les valeurs du trousseau et les fichiers de connexion des CLI",
    "Les fichiers des projets et les points de contrôle",
    "Les notes du vault : elles sont dans leur propre dossier, à sauvegarder à part",
    "La langue, l’apparence, les raccourcis, l’image de fond et la sonnerie",
  ],

  yer: {
    missing:
      "Le dossier n’est pas là. S’il est sur une clé USB, branchez-la, ou choisissez un autre dossier.",
    phoenix_data:
      "C’est le dossier de Phoenix lui-même. Si l’historique est abîmé, la sauvegarde l’est aussi ; choisissez un autre endroit.",
    git_folder:
      "On ne sauvegarde pas dans le dossier .git d’un projet. Choisissez un autre dossier.",
    vault: "C’est l’intérieur du vault, réservé aux notes. Choisissez un autre dossier.",
    holds_key:
      "Une clé exportée se trouve dans ce dossier. La sauvegarde et la clé ne doivent pas être au même endroit.",
    holds_backups: "Ce dossier contient des sauvegardes. La clé n’est pas écrite au même endroit.",
    project:
      "Des agents travaillent dans ce projet et pourraient lire la clé. Choisissez un autre dossier.",
    unwritable: "Impossible d’écrire dans le dossier. Il est peut-être plein ou en lecture seule.",
  },
  sorun: {
    gone: "La sauvegarde ou son dossier n’est plus là.",
    other_key:
      "La clé essayée n’ouvre pas cette sauvegarde. Elle a été faite avec une autre clé, ou le fichier a changé.",
    not_a_key_file: "Le fichier choisi n’est pas une clé Phoenix.",
    newer: "Elle vient d’un Phoenix plus récent. Mettez d’abord Phoenix à jour.",
    damaged: "Le fichier est abîmé ou a été modifié après coup. Il ne sera pas restauré.",
  },
  parca: {
    permissions: "Autorisations",
    kept_answers: "Autorisations enregistrées",
    agent_limits: "Agents en même temps",
    agents: "Agents",
    guidelines: "Règles",
    workspace: "Réglages des sessions",
    local_models: "Modèles locaux",
    model_routing: "Règles de choix du modèle",
    mcp_servers: "Serveurs MCP",
    routines: "Tâches planifiées",
    vault: "Réglages du vault",
    memory: "Mémoire",
    session_list: "Liste des sessions",
    task_boards: "Cartes de tâches",
    rooms: "Messages et notes des salles",
    other: "Autres réglages",
  },
  kapanan: {
    shell_commands: () => "Commandes shell sans demander",
    file_changes: () => "Modifier des fichiers sans demander",
    codex: () => "Autorisations assouplies de Codex",
    allow_rules: (sayi) =>
      adet(sayi, "règle de commande qui autorise", "règles de commande qui autorisent"),
    keeping_answers: () => "Enregistrer des règles depuis la carte d’autorisation",
    computer: () => "Utilisation de l’ordinateur par les agents",
    secret_files: () => "Lire des fichiers de clés et de mots de passe sans demander",
    kept_closed: (sayi) =>
      adet(sayi, "interdiction levée pour les agents", "interdictions levées pour les agents"),
    spoken_harm: () =>
      "Faire sans demander ce qui est demandé à voix haute, même si c'est irréversible",
    spoken_search: () => "Ignorer votre propre hook pour les recherches web d'un chat vocal",
    kept_answers: (sayi) => adet(sayi, "autorisation enregistrée", "autorisations enregistrées"),
    agent_permissions: (sayi) =>
      `Autorisations plus larges qu’aujourd’hui pour ${adet(sayi, "agent", "agents")}`,
    role_limits: (sayi) => `Limites plus larges qu’aujourd’hui pour ${adet(sayi, "rôle", "rôles")}`,
    vault_for_agents: () => "Vault ouvert aux agents",
    memory_for_agents: () => "Mémoire ouverte aux agents",
    memories: (sayi) => `${adet(sayi, "souvenir", "souvenirs")} sans votre accord`,
    rooms: (sayi) => `${adet(sayi, "salle ouverte", "salles ouvertes")}`,
    moving_chats: () => "Déplacer une discussion vers un autre fournisseur",
    skill_suggestions: () => "Suggestions de compétences par les agents",
    local_models: () => "Chercher et utiliser des modèles locaux",
    model_routing: () => "Choix du modèle par des règles",
    mcp_servers: (sayi) => adet(sayi, "serveur MCP activé", "serveurs MCP activés"),
    routines: (sayi) => adet(sayi, "tâche planifiée activée", "tâches planifiées activées"),
    unknown: (sayi) => `${adet(sayi, "réglage inconnu", "réglages inconnus")} de cette version`,
  },

  geriYukleBaslik: (zaman) => `Restaurer · ${zaman}`,
  once: "D’abord",
  yedekAlinir: "L’état actuel est sauvegardé",
  silinmez: "Aucun fichier n’est supprimé",
  degisecekler: "Ce qui change",
  eklenir: (sayi) => adet(sayi, "session ajoutée", "sessions ajoutées"),
  cikar: (sayi) =>
    `${adet(sayi, "session quitte", "sessions quittent")} la liste et ${sayi < 2 ? "reste" : "restent"} dans la sauvegarde faite d’abord`,
  oturumlar: "Sessions",
  degisir: "change",
  degismez: "Les sessions et les réglages restent les mêmes.",
  kapaliGelecekler: "Revient désactivé · sans effet tant que vous ne le réactivez pas",
  kapali: "désactivé",
  yedekBilgisi: (surum, oturumlar) => `Faite avec Phoenix ${surum}, ${oturumlar}`,
  yedegeBakiliyor: "Vérification de toute la sauvegarde…",
  yenidenBaslar: "Phoenix redémarre et s’ouvre dans l’état de la sauvegarde.",
  geriYukleniyor: "Préparation…",
  anahtarGerek:
    "Cette sauvegarde a été faite avec une autre clé. Choisissez le fichier de clé exporté sur cet ordinateur-là.",
  anahtarSec: "Choisir le fichier de clé",
  mesgul: "Un agent travaille. Réessayez quand il aura fini ou que vous l’aurez arrêté.",
  degisti:
    "La sauvegarde ou les réglages ont changé entre-temps. Regardez ce qui change maintenant et confirmez à nouveau.",
  saklanamadi: "L’état actuel n’a pas pu être sauvegardé, donc rien n’a été restauré.",
  iptal: "Annuler",
  kapat: "Fermer",

  hazir: "La restauration est prête",
  hazirAciklama:
    "Elle prend effet au redémarrage de Phoenix. Ce qui est écrit d’ici là ne sera pas dans l’historique restauré.",
  yenidenBaslat: "Redémarrer",
  baslatilamadi:
    "Phoenix n’a pas pu redémarrer. Quittez-le depuis l’icône de la zone de notification puis rouvrez-le.",

  bulguBaslik: "Sauvegarde non écrite",
  bulguAciklama:
    "L’historique contient du texte qui ressemble à une clé ou à un mot de passe. Vous voyez où ci-dessous, pas ce qu’il dit.",
  bulgular: "Emplacements",
  olay: (sira) => `événement ${s(sira)}`,
  adsiz: "Session sans titre",
  ayar: "Réglage",
  bulguDaha: (sayi) => adet(sayi, "autre endroit", "autres endroits"),
  neYapmali: "Ce que vous pouvez faire",
  gercekse: "Si c’est une vraie clé, remplacez-la là où vous l’avez obtenue.",
  gizleAciklama:
    "Si vous sauvegardez en masquant, des points couvrent ces endroits dans la sauvegarde. L’historique de Phoenix ne change pas.",
  gizleyerek: "Sauvegarder en masquant",
  gizleyerekGeri: "Sauvegarder en masquant et restaurer",

  anahtarUyari:
    "Ce fichier est la clé de vos sauvegardes. Quiconque l’obtient avec une sauvegarde peut lire toutes vos sessions.",
  anahtarNerede: "Gardez-le à part des sauvegardes, par exemple sur une autre clé USB.",
  anahtarBesideDegil: "Il n’est pas écrit dans un dossier de sauvegardes",
  anahtarGosterilmez: "Sa valeur n’est affichée sur aucun écran",
  anahtarYaz: "Choisir un dossier et écrire",
  anahtarYazildi: (dosya) => `Clé écrite : ${dosya}`,

  okunamadi: "Impossible de lire les sauvegardes",
  yedeklenemedi: "Aucune sauvegarde faite",
  ozenDegismedi: "Ce réglage n’a pas changé",
  klasorOlmaz: "Ce dossier ne convient pas",
  geriYuklenemedi: "Restauration non faite",
  anahtarYazilamadi: "Clé non écrite",
  yazildi: (dosya) => `Sauvegarde écrite : ${dosya}`,
};
