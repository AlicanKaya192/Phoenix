import type { SesliMetinleri } from "./tr";

export const fr: SesliMetinleri = {
  dinliyor: "J’écoute",
  duydu: "Entendu",
  gitmedi: "Impossible de demander",
  konusuyor: "Je dis la réponse",
  sustur: "Silence",
  kapat: "Fermer",
  tasi: "Glisser pour déplacer",
  yaziyor: "Écrit",
  secenekler: "Les choix :",
  sormaz: {
    baslik: "Agit sans demander dans cette discussion",
    alt: "Vous avez dit « tout autoriser » à voix haute. Ce qui est irréversible reste demandé.",
    geri: "Redemander",
  },
  mikrofon: {
    kapat: "Couper le micro",
    ac: "Activer le micro",
    kapandi: "Micro coupé",
    acildi: "Micro activé",
  },
  anlik: {
    ses: (yuzde) => `Volume ${yuzde} %`,
    sessiz: "Son coupé",
    play: "Lecture en cours",
    pause: "Musique en pause",
    next: "Titre suivant",
    previous: "Titre précédent",
    calanYok: "Rien n’est en lecture",
    parlaklik: (yuzde) => `Luminosité ${yuzde} %`,
    pil: (yuzde, sarjda) => `Batterie ${yuzde} %${sarjda ? ", sur secteur" : ""}`,
    goruntu: "La capture est dans vos images",
    tamam: "C’est fait",
    aciliyor: (ad) => `Ouverture de ${ad}`,
  },
  ayar: {
    grup: "Parler à Phoenix",
    dinle: "Écouter quand on dit « Phoenix »",
    dinleAciklama:
      "Le micro reste ouvert et n’attend que le mot « Phoenix ». Ce que vous dites devient du texte sur cet ordinateur et n’est pas gardé. Vous pouvez aussi donner une autorisation à la voix ; ce qui supprime des données se confirme seulement à la main. Quand vous demandez la météo, seuls la ville et le jour sont envoyés à open-meteo.com.",
    adaKapali: "Ne fonctionne pas quand l’île est désactivée.",
    dinliyor: "À l’écoute. Dites par exemple « Phoenix, what time is it? »",
    hazirlaniyor: "Préparation…",
    dinlemeDosyasi: (boyut: string) =>
      `Il faut d’abord télécharger le modèle d’écoute : ${boyut}, une seule fois, depuis huggingface.co.`,
    kart: "Écouter avec la carte graphique",
    kartDosyasi: (boyut: string) =>
      `Votre carte graphique peut vous entendre plus vite et avec moins d’erreurs. Son modèle fait ${boyut}, téléchargé une seule fois depuis huggingface.co.`,
    sesDosyasi: (boyut: string) =>
      `Il faut d’abord télécharger le modèle de voix : ${boyut}, une seule fois, depuis huggingface.co. D’ici là, les réponses s’affichent à l’écran.`,
    indir: "Télécharger",
    durdur: "Arrêter",
    iniyor: (yuzde: number) => `Téléchargement : ${yuzde} %`,
    indirilemedi: {
      unreachable:
        "Téléchargement impossible. Vérifiez la connexion ; il reprendra où il s’est arrêté.",
      wrong: "Le fichier reçu n’était pas celui attendu et a été supprimé. Réessayez.",
      not_kept: "Le fichier n’a pas pu être enregistré. Vérifiez la place sur le disque.",
    },
    sagir: {
      no_microphone:
        "Aucun micro trouvé. L’écoute commence d’elle-même dès que vous en branchez un.",
      not_allowed:
        "Windows n’autorise pas le micro : activez-le dans Paramètres, Confidentialité et sécurité, Microphone.",
      no_model: "Le modèle d’écoute n’a pas pu être lu.",
      unsupported: "Ne fonctionne pas encore sur cet ordinateur.",
      gone: "L’écoute s’est arrêtée. Désactivez-la puis réactivez-la.",
    },
    dil: "La langue que vous parlez",
    dilAciklama:
      "Les fichiers de langue sont communs : rien d’autre à télécharger. Hors du turc et de l’anglais, c’est l’agent et non Phoenix qui s’occupe des rappels ou de la météo, ce qui prend un peu plus de temps.",
    cinceSes: "Voix chinoise",
    cinceDosyasi: (boyut: string) =>
      `Pour entendre les réponses en chinois, il faut télécharger un fichier de voix à part : ${boyut}, une seule fois, depuis huggingface.co. D’ici là, les réponses s’affichent à l’écran. Cette langue n’a qu’une voix de femme.`,
    cevap: "Réponses",
    cevapAciklama:
      "La façon dont la réponse arrive quand vous parlez. Une discussion commencée ainsi est enregistrée dans le vault sans demander, sauf si « Ne jamais enregistrer » est choisi.",
    sormadan: "Faire ce que je dis sans demander",
    sormadanAciklama:
      "Ouvrir un programme, dessiner, écrire un fichier ou chercher sur le web n’attend aucune autorisation. Supprimer, envoyer, télécharger et installer reste demandé.",
    mikrofon: "Microphone",
    mikrofonAciklama:
      "Quand il est coupé, Phoenix ne vous entend pas du tout ; le reste continue. Le bouton du micro sur l’île fait la même chose.",
    mikrofonSimdiKapali: "Le micro est coupé. Phoenix ne vous entend pas.",
    mikrofonTusu: "Raccourci du micro",
    mikrofonTusuAciklama: "Coupe et active le micro, quel que soit le programme.",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Maj + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "À voix haute", yazi: "Texte à l’écran" },
    ses: "La voix de Phoenix",
    sesAciklama: "La voix est créée par une IA sur cet ordinateur.",
    sesler: { F1: "Femme", M4: "Homme" },
    dene: "Écouter",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "Place du texte",
    yerAciklama: "Il commence au milieu de l’écran. Faites-le glisser où vous voulez, il y reste.",
    ortala: "Remettre au milieu",
  },
};
