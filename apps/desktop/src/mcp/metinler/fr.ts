import type { McpMetinleri } from "./tr";

const serveurs = (n: number) => (n > 1 ? `${n} serveurs` : `${n} serveur`);
const outils = (n: number) => (n > 1 ? `${n} outils` : `${n} outil`);

export const fr: McpMetinleri = {
  sunucular: "Serveurs",
  ozet: (n, acik) =>
    acik > 1 ? `${serveurs(n)} · ${acik} activés` : `${serveurs(n)} · ${acik} activé`,
  iceAktar: "Importer",
  sunucuEkle: "Ajouter un serveur",
  sutunSunucu: "Serveur",
  sutunDurum: "État",
  sutunDeneme: "Dernier essai",
  sutunEylem: "Essayer, activer ou désactiver",
  onayli: "approuvé",
  onaysiz: "non approuvé",
  denenmedi: "pas essayé",
  denenemez: "essai impossible",
  cevapYok: (zaman) => `pas de réponse · ${zaman}`,
  aracSayisi: (n, zaman) => `${outils(n)} · ${zaman}`,
  dene: "Essayer",
  deneAdi: (ad) => `${ad} : essayer`,
  duzenleAdi: (ad) => `${ad} : modifier`,
  degisti: "La commande a changé. Elle ne s'exécutera pas avant une nouvelle approbation.",
  inceleVeOnayla: "Vérifier et approuver",
  degerYok: (adlar) => `Pas de valeur pour ${adlar}. Le serveur reste désactivé en attendant.`,
  degeriGir: "Saisir la valeur",
  bos: "Aucun serveur pour l'instant",
  bosAciklama:
    "Tant que tu n'en ajoutes ou n'en importes pas, rien ne s'exécute et aucun fichier de réglages n'est lu.",

  hesapBagla: "Connecter un compte",
  hesapBasligi: (ad) => `Compte ${ad}`,
  baglaAdi: (ad) => `Connecter le compte ${ad}`,
  bagla: "Connecter",
  hesapAciklama:
    "La page de connexion du service s’ouvre dans ton navigateur. Phoenix ne voit jamais ton mot de passe ; la clé reçue reste dans le trousseau de cet ordinateur et n’est pas donnée aux agents.",
  hesapRiski:
    "Ce que l’agent donne aux outils part vers ce service, et il peut y demander tout ce que ton compte permet. Chaque appel passe par les règles d’autorisation.",
  baskaHizmet: "Adresse MCP d’un autre service",
  girisBekleniyor: (ad) =>
    `Connecte-toi et donne l’accès sur la page ${ad} ouverte dans ton navigateur. Cette fenêtre se fermera ensuite toute seule.`,
  sayfayiAc: "Rouvrir la page",
  sayfadaDonus: "Tu peux revenir à Phoenix et fermer cet onglet.",
  hesapBagli: "compte connecté",
  baglantiyiKes: "Déconnecter",
  baglantiyiKesAdi: (ad) => `${ad} : déconnecter le compte`,
  hesapBitti: "Le compte est déconnecté. Les agents ne pourront l’utiliser qu’une fois reconnecté.",
  yenidenBagla: "Reconnecter",

  neredeDurur: "Où c'est écrit",
  tanimlar: "Liste des serveurs",
  tanimlarAciklama:
    "Dans l'historique chiffré de Phoenix. Les fichiers de réglages des CLI ne sont pas touchés.",
  sirlar: "Secrets dans les variables d'environnement",
  sirlarAciklama:
    "Gardés dans le trousseau du système ; masqués à l'écran, jamais dans l'historique.",
  herZamanAcik: "toujours activé",
  not: "Chaque appel d'outil d'un serveur passe par les règles d'autorisation. Les agents ne peuvent pas modifier la liste ; si la commande, un paramètre ou un nom de variable change, le serveur doit être approuvé à nouveau.",
  sonrakiOturum:
    "Les changements de la liste valent pour les nouvelles sessions ; celles en cours ne changent pas.",
  kimlereVerilir:
    "Les serveurs activés sont donnés aux sessions de Claude, Codex et Gemini. Une adresse qui demande la valeur d'un en-tête n'est donnée qu'à Claude ; il faudrait dire la valeur même aux autres.",

  duzenleBaslik: (ad) => `Modifier ${ad}`,
  ad: "Nom",
  ajan: "Agent",
  yalnizcaClaude: "Claude seulement",
  komutYaDaAdres: "Commande ou adresse",
  komutYardimi:
    "Aucun shell ne lit la commande : ~, $ et | sont transmis tels quels. Mets entre guillemets un paramètre qui contient des espaces.",
  degiskenler: "Variables d'environnement",
  basliklar: "En-têtes",
  degiskenAdi: (sira) => `Nom de la variable ${sira}`,
  degiskenDegeri: (sira) => `Valeur de la variable ${sira}`,
  kayitliDeger: "enregistrée, écris pour remplacer",
  degiskenEkle: "Ajouter une variable",
  baslikEkle: "Ajouter un en-tête",
  degiskeniCikar: (sira) => `Retirer la variable ${sira}`,
  degerYardimi:
    "Les valeurs vont dans le trousseau du système. Une fois enregistrées, elles ne s'affichent plus, même ici.",
  tirnakAcik: "Un guillemet n'est pas fermé.",
  onayDusecek:
    "Enregistrer retire l'approbation et désactive le serveur ; tu le vérifieras à nouveau en l'activant.",
  ekle: "Ajouter",
  kaydet: "Enregistrer",
  kaldir: "Retirer",
  kaldirOnay: "Retirer avec ses valeurs",
  kaldirAdi: (ad) => `Retirer : ${ad}`,
  kaldirBasligi: (ad) => `Retirer ${ad} ?`,
  kaldirAciklama:
    "Son compte lié et les valeurs gardées par Phoenix sont aussi supprimés. Les agents ne pourront plus l’utiliser ; tu peux l’ajouter à nouveau.",
  iptal: "Annuler",
  kapat: "Fermer",

  onayBasligi: (ad) => `Activer ${ad} ?`,
  onayKomut:
    "Tant qu'il est activé, les nouvelles sessions exécutent cette commande sur cet ordinateur, avec ton compte :",
  onayAdres: "Tant qu'il est activé, les nouvelles sessions se connectent à cette adresse :",
  onayRiskKomut:
    "Le programme peut accéder à tes fichiers et au réseau. Phoenix demande pour ses appels d'outils mais ne peut pas surveiller le programme lui-même.",
  onayRiskAdres: "Ce que l'agent transmet aux outils part vers cette adresse.",
  ortam: "Variables",
  gonderilenBasliklar: "En-têtes",
  anahtarliktan: "valeur du trousseau",
  onaylaVeAc: "Approuver et activer",

  deneBasligi: (ad) => `Essayer ${ad}`,
  deneMetni: "Cette commande va s'exécuter maintenant sur cet ordinateur, avec ton compte :",
  deneRiski:
    "Pendant qu'il tourne, le serveur peut accéder à tes fichiers et au réseau. Il est arrêté dès que la liste des outils est reçue.",
  calistir: "Exécuter",
  calisiyor: "En cours…",
  araclar: outils,
  dahasiVar: "La liste continue ; seul le début est affiché.",
  aracYok: "Le serveur a répondu mais ne propose aucun outil.",
  aracNotu: "Les noms et descriptions viennent du serveur.",

  iceAktarBasligi: "Importer des serveurs",
  okunuyor: "Lecture des fichiers…",
  dosyaYok: "Le fichier n'existe pas.",
  dosyaOkunamadi: "Le fichier n'a pas pu être lu.",
  dosyadaSunucuYok: "Aucun serveur dans le fichier.",
  zatenEkli: "déjà ajouté",
  okunamayanTanim:
    "Utilise un réglage que Phoenix ne prend pas en charge (comme $NAME, sse ou une connexion).",
  aktarinca: "À l'importation",
  aktarmaKurallari: [
    "Le serveur arrive désactivé et non approuvé",
    "Sa commande complète est affichée avant de s'exécuter",
    "Les valeurs des variables sont copiées dans le trousseau",
    "Les fichiers d'origine ne changent pas",
  ],
  aktar: (n) => `Importer (${n})`,

  acilamadi: (adlar) => `Serveur MCP non ouvert : ${adlar}. La session continue sans ses outils.`,
  denetim: (n) => (n === 0 ? "Aucun serveur MCP activé" : `Serveurs MCP activés : ${n}`),
  ret: {
    unknown: "Ce serveur n'est plus dans la liste.",
    name_invalid:
      "Un nom a 32 caractères au plus : lettres anglaises, chiffres, tirets et traits de soulignement simples.",
    name_reserved: "Ce nom est réservé. Choisis-en un qui ne commence pas par « phoenix ».",
    name_taken: "Un serveur porte déjà ce nom.",
    command_missing: "Écris une commande ou une adresse.",
    command_not_absolute:
      "Donne le nom seul du programme (comme npx) ou son chemin complet. Un chemin relatif au dossier pourrait lancer un autre programme du projet.",
    text_invalid:
      "La commande est trop longue, ou contient un saut de ligne ou un caractère invisible.",
    secret_in_text:
      "La commande ou l'adresse semble contenir un mot de passe ou une clé, à la vue de tous. Saisis-le plutôt comme variable.",
    address_not_allowed:
      "Seules les adresses commençant par https:// ou http://127.0.0.1 sont acceptées, sans nom d'utilisateur ni mot de passe.",
    not_what_was_seen: "Le serveur a changé pendant que tu le regardais. Regarde-le et réessaie.",
    vault_failed: "Le trousseau du système n'a pas pris ou pas donné la valeur.",
    sign_in_not_offered: "Cette adresse ne propose pas de connexion avec un compte.",
    sign_in_needs_registration:
      "Ce service n’accepte que les applications enregistrées chez lui à l’avance ; ton compte ne peut pas être connecté d’ici.",
    sign_in_unreachable: "Le service est injoignable. Vérifie ta connexion et réessaie.",
    sign_in_not_safe:
      "Ce que l’adresse dit de la connexion ne concorde pas. Rien n’a été connecté, car ce n’est pas sûr.",
    sign_in_refused: "La connexion n’a pas été autorisée.",
    sign_in_timed_out: "La connexion n’a pas été terminée en dix minutes. Réessaie.",
    sign_in_given_up: "La connexion a été abandonnée.",
  },
  retAdli: {
    variable_invalid: (ad) => `« ${ad} » ne peut pas être un nom de variable ou d'en-tête.`,
    variable_repeated: (ad) => `« ${ad} » apparaît deux fois.`,
    value_invalid: (ad) =>
      `La valeur de « ${ad} » est trop longue ou contient un caractère inutilisable.`,
    value_missing: (ad) => `« ${ad} » n'a pas de valeur. Le serveur ne s'ouvre pas sans elle.`,
  },
  deneme: {
    program_not_found: "Programme introuvable. Vérifie qu'il est installé et bien écrit.",
    argument_not_safe: (parametre) =>
      `Ce programme est un script Windows (.cmd ou .bat) ; le paramètre « ${parametre} » ne peut pas lui être transmis sans risque. Il n'a pas été exécuté.`,
    not_started: "Le serveur n'a pas pu démarrer.",
    ended: (kod) =>
      kod === null
        ? "Le serveur s'est fermé sans répondre."
        : `Le serveur s'est fermé sans répondre (code de sortie ${kod}).`,
    timed_out: "Le serveur n'a pas répondu en une minute et a été arrêté.",
    too_much_output: "Le serveur a écrit trop de texte et a été arrêté.",
    not_understood: "La réponse n'est pas celle d'un serveur MCP.",
    address_not_tried: "Les serveurs à une adresse ne peuvent pas être essayés ici.",
  },
};
