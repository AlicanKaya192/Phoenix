import type { SonraMetinleri } from "./tr";

export const fr: SonraMetinleri = {
  zamanla: "Planifier le message",
  zamaniDegistir: "Changer l’heure",
  zamaniKaldir: "Retirer l’heure",
  gonderilecek: (an) => `${an} · sera envoyé`,
  ipucu: (proje) => `${proje} · message planifié · Ctrl Entrée le planifie`,
  hazir: {
    saat: "Dans une heure",
    aksam: "Ce soir",
    sabah: "Demain matin",
    kota: "Au renouvellement du quota",
  },
  baskaZaman: "Un autre moment",
  gun: "Jour",
  saat: "Heure",
  sec: "Choisir",
  baslik: (sayi) => (sayi === 1 ? "1 message planifié" : `${sayi} messages planifiés`),
  burada: "reste ici jusqu’à l’envoi",
  duzenle: "Modifier",
  iptal: "Annuler",
  simdiGonder: "Envoyer maintenant",
  duzenleBaslik: "Modifier le message planifié",
  mesaj: "Message",
  zaman: "Moment",
  kaydet: "Enregistrer",
  tutulan: {
    missed: "Phoenix n’était pas en marche à l’heure prévue. Non envoyé.",
    not_taken: "Il n’a pas pu être remis à l’agent. Non envoyé.",
    locked_by_policy: "Le fichier de politique de cet ordinateur ne l’autorise pas. Non envoyé.",
  },
  kotaBekler: (an) =>
    an === null
      ? "Le quota est épuisé et son renouvellement est inconnu. Le message partira ensuite."
      : `Le quota est épuisé, renouvellement ${an}. Le message partira ensuite.`,
  eksiz: "Un message avec des fichiers ou des images ne peut pas être planifié.",
  politika: "Le fichier de politique de cet ordinateur n’autorise pas les messages planifiés.",
  olmadi: "Phoenix n’a pas pu le faire. Réessayez.",
  redler: {
    no_such_message: "Ce message n’est plus dans la liste ; il a été envoyé ou annulé.",
    no_such_chat: "Cette discussion n’existe plus.",
    no_text: "Le message ne peut pas être vide.",
    too_long: "Le message est trop long.",
    too_many: "Impossible de planifier plus de messages. Annulez-en un d’abord.",
    holds_secret:
      "Quelque chose dans le texte ressemble à un mot de passe ou à une clé. Retirez-le.",
    bad_time: "Choisissez un moment à venir, dans l’année. Écrivez l’heure comme 09:00.",
    locked_by_policy: "Le fichier de politique de cet ordinateur ne l’autorise pas.",
  },
  gorev: {
    baslatti: (ad) => ["Lancé par la tâche ", ad],
    kosullar: "sans surveillance · mode strict",
    bekliyor: "La tâche attend",
    beri: (an) => `début de l’attente : ${an}`,
    kota: "Quota",
    doldu: (an) =>
      an === null ? "épuisé, renouvellement inconnu" : `épuisé, renouvellement ${an}`,
    bilinmiyor: "inconnu",
    yuzde: (yuzde) => `${yuzde} % utilisé`,
    kartBaslik: (ajan) => `Quota d’utilisation de ${ajan} épuisé`,
    yenilenme: (an, program) => `renouvellement ${an} · indiqué par ${program}`,
    yenilenmeBilinmiyor: "renouvellement inconnu",
    surer:
      "La tâche attend ici et reprendra d’elle-même là où elle s’est arrêtée, dès le renouvellement du quota.",
    sorulur:
      "La tâche attend ici. Phoenix ne devine pas quand le quota se renouvelle : il le demande de temps en temps, puis la tâche reprend là où elle s’est arrêtée.",
    durdur: "Arrêter la tâche",
    dene: "Essayer maintenant",
  },
};
