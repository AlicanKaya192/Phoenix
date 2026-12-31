import type { MobilMetinleri } from "./tr";

export const fr: MobilMetinleri = {
  baglan: "Se connecter à un ordinateur",
  bagliDegil: "Pas encore connecté",
  okutNasil:
    "Sur l’ordinateur, ouvrez Paramètres › Téléphone et association, cliquez sur « Afficher le code » et scannez-le. Les deux doivent être sur le même réseau.",
  cerceveIcine: "Placez le code dans le cadre",
  kameraYok:
    "La caméra n’a pas pu s’ouvrir. Vous pouvez saisir le numéro affiché à côté du code QR.",
  elleNasil:
    "À côté du code QR sur l’ordinateur se trouve un numéro à 8 chiffres. Saisissez-le ici.",
  elleGir: "Saisir le code",
  kodYaz: "Numéro à 8 chiffres",
  yanlisSayi: "Ce numéro est incorrect. Saisissez à nouveau celui affiché sur l’ordinateur.",
  devam: "Continuer",
  gecersiz: "Ce n’est pas un code Phoenix, ou il est incomplet.",
  cevapYok:
    "L’ordinateur ne répond pas. Les deux sont-ils sur le même réseau, le code est-il encore affiché et le pare-feu de l’ordinateur autorise-t-il Phoenix ?",
  agIzni: "Accès au réseau local requis",
  agIzniNeden:
    "Le téléphone ne trouve votre ordinateur que sur votre propre réseau. Sans cette autorisation, il ne peut pas l’atteindre.",
  agIzniVer: "Autoriser",
  saklanmadi: "L’ordinateur n’a pas pu être enregistré. Vérifiez l’espace libre du téléphone.",
  dogrula: "Vérifier le code",
  dogrulaAlt: "Se connecter à un ordinateur",
  bilgisayardaki: "Il doit être identique à celui de l’ordinateur",
  degil: "Différent",
  ayni: "Identique, connecter",
  bekliyor: "En attente de votre confirmation sur l’ordinateur…",
  olmadi: "Association impossible. Affichez un nouveau code sur l’ordinateur.",
  baglandi: "Connecté",
  yetkiNotu: "Vous activez l’écriture et l’approbation depuis l’ordinateur.",
  simdilikOkuma: "Lecture seule pour l’instant",
  sohbetler: "Discussions",
  onaylar: "Accords",
  istatistik: "Statistiques",
  ayarlar: "Paramètres",
  bagli: "Connecté à l’ordinateur",
  araniyor: "Recherche de l’ordinateur…",
  cikarildi: "L’ordinateur ne connaît pas ce téléphone. Associez-le de nouveau.",
  telefonEski: "Phoenix sur le téléphone est trop ancien. Mettez-le à jour.",
  bilgisayarEski: "Phoenix sur l’ordinateur est trop ancien. Mettez-le à jour.",
  sohbetYok: "Aucune discussion à afficher",
  sohbetYokNasil:
    "Sur l’ordinateur, faites un clic droit sur une discussion et choisissez « Afficher sur le téléphone », ou activez toutes les discussions dans les paramètres.",
  calisiyor: "Travaille",
  onayBekliyor: "Attend votre accord",
  yaz: "Écrire un message…",
  yazamaz:
    "L’écriture est désactivée. Activez-la sur l’ordinateur dans Paramètres › Téléphone et association.",
  ara: "Rechercher",
  bulunamadi: "Aucune discussion trouvée",
  suruyor: "En cours",
  kapat: "Fermer",
  neYapalim: "Sur quoi travaille-t-on ?",
  aciliyor: "Ouverture de la discussion…",
  nerede: "Le travail se fait sur votre ordinateur et continue même téléphone éteint.",
  gunluk: "Utilisation par jour",
  az: "Moins",
  cok: "Plus",
  oncekiGun: "Jour précédent",
  sonrakiGun: "Jour suivant",
  gunBos: "Aucun agent n’a travaillé ce jour-là.",
  gununSohbetleri: "Discussions de ce jour",
  gizliSohbet: (sayi: number) => `${sayi} de plus, non affichées sur le téléphone`,
  token: "jetons",
  tur: "tours",
  etkinGun: "Jours actifs",
  seri: "Série en cours",
  enUzunSeri: "Plus longue série",
  gunSayisi: (sayi: number) => `${sayi} j`,
  yogunSaat: "Heure la plus active",
  cokModel: "Le plus utilisé",
  modeller: "Modèles",
  okunuyor: "Lecture…",
  donem: "Période",
  donemler: { hepsi: "Tout", otuzGun: "30 jours", yediGun: "7 jours" },
  ilkKayit: (tarih: string) =>
    `Premier enregistrement : ${tarih}. Les périodes plus longues apparaîtront quand les enregistrements remonteront assez loin.`,
  yeniSohbet: "Nouvelle discussion",
  hangiKlasor: "Dossier",
  projesiz: "Sans projet",
  ajan: "Agent",
  ilkMesaj: "Votre premier message",
  durdur: "Arrêter",
  geri: "Retour",
  gonderilemedi: "Non envoyé. Vérifiez la connexion à l’ordinateur.",
  onayYok: "Rien n’attend votre accord",
  onayVeremez:
    "L’approbation est désactivée. Activez-la sur l’ordinateur dans Paramètres › Téléphone et association.",
  parmakIzi: "Votre empreinte est demandée pour approuver",
  parmakIziNeden: "Vous approuvez une action dans Phoenix",
  bugun: "Aujourd’hui",
  oturum: "discussions",
  onay: "oui",
  ret: "non",
  okunamadi: "Les statistiques n’ont pas pu être lues",
  bilgisayar: "Ordinateur",
  unut: "Oublier l’ordinateur",
  unutAciklama:
    "Le téléphone abandonne la connexion. Retirez-le aussi de la liste sur l’ordinateur.",
  unutEmin: "Oublier cet ordinateur ?",
  vazgec: "Annuler",
  tema: "Thème",
  temalar: {
    phoenix: "Phoenix",
    koyu: "Sombre",
    acik: "Clair",
  },
  sistem: "Système",
  dil: "Langue",
  baglantiYok: "Aucun ordinateur connecté",
  baglantiYokNasil:
    "Vos discussions sont conservées par Phoenix sur votre ordinateur. Connectez-vous une fois pour les voir ici.",
  baglantiKur: "Se connecter",
  koptu: "L’ordinateur n’est plus connecté",
  koptuNe: "Est-il allumé et sur le même réseau ? Nouvelle tentative en cours.",
  ajanVeModel: "Agent et modèle",
  modellerAliniyor: "Chargement des modèles…",
  modelYok: (ad: string) => `Les modèles de ${ad} ne sont pas disponibles.`,
  tasimaNerede: "Vous pouvez l’activer sur l’ordinateur dans Paramètres › Général.",
  sohbetMenusu: "Menu de la discussion",
  sohbetiSil: "Supprimer la discussion",
  silinsinMi: "Supprimer cette discussion ?",
  silAciklama:
    "Elle sera définitivement supprimée du téléphone et de l’ordinateur. Cette action est irréversible.",
  sil: "Supprimer",
  silinemedi: "La discussion n’a pas été supprimée. Réessayez.",
  sonSohbetler: "Discussions récentes",
  sohbetinAdi: "Nom de la discussion",
  kaydet: "Enregistrer",
  degismedi: "Rien n’a été modifié. Réessayez.",
  sinirlar: "Limites du compte",
  yenile: "Actualiser",
  sikiNe:
    "Le travail lancé depuis le téléphone s’exécute en mode strict : l’agent demande avant chaque commande.",
  sesle: "Écrire à la voix",
  dinliyor: "J’écoute…",
  dinlemeyiBitir: "Arrêter l’écoute",
  mikrofonKapali:
    "Le micro n’est pas autorisé. Autorisez-le pour Phoenix dans les réglages du téléphone.",
  duyulmadi: "Vos paroles n’ont pas pu être transcrites. Réessayez.",
  buTelefon: {
    baslik: "Ce téléphone",
    bildirim: "Notifications",
    bildirimNe:
      "Prévient quand un agent a fini ou attend votre réponse alors que l’application est en arrière-plan. Rien de la conversation n’est affiché.",
    bildirimKapali: "Les notifications de Phoenix sont désactivées dans les réglages du téléphone.",
    eller: "Laisser les agents utiliser ce téléphone",
    ellerNe:
      "À votre demande, un agent ouvre des applications, touche et écrit. Il n’écrit aucun mot de passe et demande avant d’envoyer, d’acheter ou de supprimer.",
    ellerYetki:
      "Activez-le aussi sur l’ordinateur : Paramètres › Téléphone et association › Régler les droits.",
    ellerAndroid:
      "Une étape reste : activez « Phoenix : agents sur ce téléphone » dans les réglages d’accessibilité d’Android.",
    ellerKisit:
      "Si Android indique « Paramètre restreint » : Infos sur l’appli › ⋮ › Autoriser les paramètres restreints.",
    ayarAc: "Ouvrir les réglages",
  },
  /** What `Away.kt` writes in the notices; the names are its own. */
  bildirimSozleri: {
    lineChannel: "Connexion",
    newsChannel: "Agents",
    stays: "Connecté à votre ordinateur",
    asks: "Un agent attend votre réponse",
    done: "Un agent a terminé",
  },
  vault: {
    baslik: "Vault",
    yetkiYok:
      "La lecture du vault est désactivée. Activez-la sur l’ordinateur : Paramètres › Téléphone et association › Régler les droits.",
    yok: "Le vault est désactivé ou vide.",
    notYok: "La note n’a pas pu être lue.",
    ara: "Rechercher dans les notes",
    kopyala: "Copier sur le téléphone",
    kopyalaNe:
      "Écrit dans le dossier de votre choix. Une note modifiée sur le téléphone n’est pas écrasée.",
    kopyalaniyor: (biten: number, hepsi: number) => `${biten} / ${hepsi} notes`,
    kopyalandi: (sayi: number) => `Notes écrites sur le téléphone : ${sayi}.`,
    kopyalanamadi: (sayi: number) => `Notes non écrites : ${sayi}. Réessayez.`,
  },
  surum: "Version",
  yardim: "Aide",
  github: "Phoenix sur GitHub",
  sorunBildir: "Signaler un problème",
  telefonSorar: "Le téléphone vous demande votre accord avant d’installer.",
  sorular: [
    {
      soru: "Comment me connecter à l’ordinateur ?",
      cevap:
        "Sur l’ordinateur, ouvrez Réglages › Téléphone et association et affichez le code. Scannez le code QR avec le téléphone ou saisissez les 8 chiffres à côté. Si les deux écrans montrent le même code, confirmez.",
    },
    {
      soru: "Le téléphone ne trouve pas l’ordinateur. Que faire ?",
      cevap:
        "Vérifiez que les deux sont sur le même réseau Wi-Fi et que Phoenix est ouvert sur l’ordinateur. Si le pare-feu Windows le demande, autorisez Phoenix. L’accès au réseau local doit être activé dans les réglages du téléphone.",
    },
    {
      soru: "Est-ce que cela marche hors de chez moi ?",
      cevap:
        "Non. Le téléphone se connecte directement à l’ordinateur sur le même réseau, sans serveur entre les deux. Il se reconnecte tout seul à votre retour.",
    },
    {
      soru: "Pourquoi ne puis-je ni écrire ni approuver ?",
      cevap:
        "Un téléphone qui vient d’être associé peut seulement lire. Sur l’ordinateur, dans Réglages › Téléphone et association, ouvrez les droits à côté de votre téléphone et activez l’écriture et l’approbation.",
    },
    {
      soru: "Où connecter mon compte Claude, ChatGPT ou Gemini ?",
      cevap:
        "Sur l’ordinateur. Phoenix ne vend aucun compte et ne coûte rien ; les agents y travaillent avec votre propre compte. Aucune donnée de compte n’arrive sur le téléphone.",
    },
    {
      soru: "Le travail s’arrête-t-il si j’éteins le téléphone ?",
      cevap:
        "Non. Le travail se fait sur l’ordinateur. Le téléphone le montre et transmet ce que vous dites.",
    },
    {
      soru: "Où va ma voix quand j’écris à la voix ?",
      cevap:
        "La reconnaissance vocale du téléphone la transforme en texte. Si votre langue est installée sur le téléphone, le son y reste ; sinon il part vers le service vocal du téléphone (Google le plus souvent). Phoenix ne garde pas votre voix.",
    },
  ],
};
