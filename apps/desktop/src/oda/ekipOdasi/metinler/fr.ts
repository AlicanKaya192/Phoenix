import type { EkipOdasiMetinleri } from "./tr";

export const fr: EkipOdasiMetinleri = {
  bolumler: "Vue de l'équipe",
  grafik: "Carte",
  oda: "Salle",
  projeYok: "Choisissez d'abord un dossier de projet pour voir sa salle.",
  okunuyor: "Lecture de la salle…",
  okunamadi: "La salle n'a pas pu être lue.",
  yenidenDene: "Réessayer",
  kapali: {
    baslik: (proje) => `${proje} : la salle est fermée`,
    ne: "Dans la salle, vous et les agents de ce projet vous écrivez et gardez des notes communes.",
    uyari:
      "Les messages vont aux autres agents, donc à leurs fournisseurs. Les agents peuvent se lancer des tours entre eux : le quota s'épuise plus vite.",
    sinir: (tur) =>
      `On vous demande la première fois qu'un agent donne du travail à un autre. Personne n'utilise les droits d'un autre, et après ${tur} tours tous vous attendent.`,
    ac: "Ouvrir la salle",
  },
  odayiKapat: "Fermer la salle",
  zincir: (tur, enCok) => `chaîne ${tur} / ${enCok}`,
  zincirNedir: (enCok) =>
    `Tours que les agents se sont lancés depuis votre dernier message dans la salle. À ${enCok}, ils s'arrêtent.`,
  zincirDoldu:
    "Les agents ne peuvent plus se lancer de tours. Écrivez dans la salle pour qu'ils continuent.",
  liderModu: "Mode chef",
  katilan: (sayi) => (sayi === 1 ? "1 agent · vous" : `${sayi} agents · vous`),
  veriNotu: "les messages des agents sont transmis comme des données",
  mesajYok: "Aucun message dans la salle pour l'instant.",
  sen: "Vous",
  lider: "chef",
  gorev: "tâche",
  mesaj: "message",
  yanitGerekmez: "sans réponse",
  turBaslamadi: "aucun tour lancé",
  yolda: "attend son tour",
  ulasmadi: "n'a pas atteint l'agent",
  yaz: "Écrivez dans la salle ; @ pour vous adresser à un agent",
  gonder: "Envoyer",
  yanitGerekmiyor: "Sans réponse",
  uyeler: "Agents dans la salle",
  odayaYaz: (ad) => `Écrire à la salle plutôt qu'à ${ad}`,
  alan: {
    kimse: "Le message s'affiche dans la salle et ne lance aucun tour.",
    biri: (ad) => `${ad} reçoit un tour avec ce message.`,
    lider: (ad) => `Le chef, ${ad}, reçoit un tour avec ce message.`,
    hepsi: (sayi) =>
      sayi === 1
        ? "Le seul agent de la salle reçoit un tour avec ce message."
        : `Chacun des ${sayi} agents de la salle reçoit un tour avec ce message.`,
    bos: "Aucun agent ne tourne dans la salle ; le message y reste.",
  },
  ret: {
    closed: "La salle est fermée : rien n'a été écrit.",
    empty: "Il n'y a rien à écrire.",
    too_long: "Trop long : rien n'a été écrit. Raccourcissez et réessayez.",
    secret:
      "Non écrit : le texte contient quelque chose qui ressemble à une clé ou un mot de passe.",
    gone: "Non écrit : cet agent ne tourne plus.",
    too_many_notes: "La salle ne peut pas garder plus de notes. Supprimez-en d'abord.",
  },
  ulasilamadi: "Phoenix n'a pas répondu. Votre texte est toujours là ; réessayez.",
  liderKarti: {
    baslik: "Chef",
    butce: (enCok) => `la chaîne s'arrête à ${enCok} aussi en mode chef`,
    senSectin: "votre choix",
    yok: "Pas de chef",
    yokAciklama: "Chaque agent vous répond, ainsi qu'à l'agent qui lui a écrit.",
    calismiyor: "Le chef ne tourne pas en ce moment",
    calismiyorAciklama:
      "Il redevient chef quand sa discussion reprend ; ou choisissez-en un autre.",
    yalnizSen: "Vous seul choisissez le chef ; les agents ne peuvent pas le changer.",
    kapaliGelir: "Le mode chef est désactivé par défaut.",
  },
  liderPenceresi: {
    baslik: "Activer le mode chef",
    aciklama:
      "L'agent choisi répartit le travail et fixe l'ordre. Les agents s'écrivent davantage : le quota s'épuise plus vite.",
    secim: "Chef · vous seul choisissez",
    yetki:
      "Le chef fait travailler chaque agent avec ses propres droits au plus ; il ne peut en donner aucun.",
    ac: "Activer",
    ajanYok: "Lancez d'abord un agent dans ce projet pour choisir un chef.",
  },
  notlar: {
    baslik: "Mémoire de la salle",
    sayi: (sayi) => (sayi === 1 ? "1 note" : `${sayi} notes`),
    bos: "Pas encore de notes.",
    yeni: "Une courte note que tous doivent connaître",
    ekle: "Ajouter une note",
    aciklama:
      "Chaque note montre qui l'a écrite et peut être supprimée. Les agents reçoivent les notes comme des données.",
    sil: (metin) => `Supprimer la note : ${metin}`,
    silinsinMi: "Supprimer définitivement ?",
    evet: "Supprimer",
    vazgec: "Annuler",
  },
  bekleme: {
    baslik: "Surveillance et attente",
    sayi: (sayi) => (sayi === 1 ? "1 agent" : `${sayi} agents`),
    bos: "Aucun agent n’attend en ce moment.",
    bitince: (ad) => `attend : la fin du tour de ${ad}`,
    bitinceYaDaSen: (ad) => `attend : que ${ad} finisse ou ait besoin de vous`,
    izliyor: (yol) => `surveille : ${yol}`,
    bekliyor: "attend",
    yalnizOkur: "lit seulement",
    aciklama:
      "Un agent qui surveille lit seulement. Celui qui attend a son tour dès que ce qu’il attend arrive.",
    haber: "nouvelle",
    bitti: (ad) => `${ad} a terminé son tour.`,
    kapandi: (ad) => `${ad} ne tourne plus.`,
    seniBekliyor: (ad) => `${ad} vous attend.`,
    degistirdi: (ad, dosyalar) => `${ad} a modifié : ${dosyalar}`,
    buTurdaOkur: "Lit seulement pendant ce tour",
  },
  sohbette: {
    odadan: "Depuis la salle",
    sinirli: (ad) => `Dans ce tour, pas plus de droits que ${ad}`,
  },
  izin: {
    baslik: (ajan, kime) => `${ajan} veut donner du travail à ${kime} depuis la salle`,
    metin: "Le message à envoyer",
    ilk: (kime) =>
      `Premier message entre ces deux-là. Si vous dites oui, ${kime} reçoit un tour et les suivants ne sont plus demandés.`,
  },
  denetim: (sayi) =>
    sayi === 0
      ? "Aucune salle n'est ouverte"
      : `Salle ouverte dans ${sayi} ${sayi === 1 ? "projet" : "projets"}`,
  arac: {
    yazdi: (kime) => `a écrit dans la salle → ${kime}`,
    okudu: "a lu la salle",
    not: "a laissé une note dans la salle",
    sordu: "a demandé une décision",
    bekliyor: "attend une nouvelle",
  },
  tirmanis: {
    ad: "par étapes",
    soruldu: (ad, saat) => `${ad} a été interrogé · ${saat}`,
    birakti: "vous laisse décider",
    simdi: "On vous demande · maintenant",
    yetkisiz:
      "Votre réponse n’est qu’une décision ; elle ne donne aucune nouvelle autorisation à un agent.",
  },
};
