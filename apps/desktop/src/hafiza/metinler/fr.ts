import type { HafizaMetinleri } from "./tr";

const adet = (sayi: number, tek: string, cok: string) => `${sayi} ${sayi < 2 ? tek : cok}`;
const souvenirs = (sayi: number) => adet(sayi, "souvenir", "souvenirs");

export const fr: HafizaMetinleri = {
  hafiza: "Mémoire",
  kullan: "Laisser les agents utiliser la mémoire",
  kullanAciklama:
    "Un agent propose ce qu’il a appris ; si vous acceptez, les sessions suivantes peuvent le retrouver. Un souvenir trouvé part chez le fournisseur de l’agent qui cherche.",
  yeniOturumda:
    "L’activer vaut pour les sessions lancées ensuite ; la désactiver prend effet aussitôt.",
  ara: "Chercher dans la mémoire",
  kapsam: "Projet",
  kayitSayisi: souvenirs,
  kapsamNotu: "Les souvenirs des autres projets n’apparaissent pas dans cette recherche.",
  projeYok:
    "Aucun projet pour l’instant. Lancez une session dans un dossier et ses souvenirs apparaîtront ici.",

  bekleyen: "En attente de votre accord",
  bekleyenNotu: "sans votre accord, rien n’est enregistré ni donné à un agent",
  bekleyenYok: "Aucune proposition n’attend votre accord.",
  onerdi: (ad) => `${ad} a proposé un souvenir`,
  birlestirmeOnerisi: "Fusion proposée",
  yerineGecer: "Si vous l’enregistrez, il remplace ceux-ci ; les originaux vont aux archives :",
  mesajAni: (saat) => `message ${saat}`,
  reddet: "Refuser",
  kaydet: "Enregistrer",
  yazilmadi: (ad, saat) =>
    `${ad}, ${saat} : la proposition contenait un secret et n’a pas été écrite.`,

  kayitlar: "Souvenirs",
  kayit: "Souvenir",
  oneren: "Proposé par",
  tarih: "Date",
  kayitYok: "Ce projet n’a aucun souvenir.",
  bulunamadi: "Aucun souvenir ne correspond à cette recherche.",
  kaynakIzi: "Provenance",
  oturum: "Session",
  mesaj: "Message",
  onaylayan: "Accepté par",
  sen: (an) => `Vous · ${an}`,
  oturumYok: "la session n’est plus dans la liste",
  mesajaGit: "Aller au message",
  birlestirme: "Fusion",
  yerineGectigi: "Remplace",
  geriAl: "Annuler la fusion",
  sil: "Supprimer le souvenir",
  arsiv: "Archives",
  arsivNotu: "aucun agent ne les reçoit",
  geriGetir: "Rétablir",
  veriNotu:
    "Le texte venu de la mémoire est donné à l’agent comme une donnée, jamais comme une instruction.",

  yazim: "Écriture dans la mémoire",
  yazimAd: "Vous demander avant d’enregistrer un souvenir",
  yazimAciklama: "C’est une proposition ; rien n’est enregistré sans votre accord.",
  sirAd: "Recherche de secrets",
  sirAciklama: "Un souvenir qui ne passe pas le contrôle n’est pas écrit.",
  projelerArasi: "Recherche entre projets",
  projelerArasiAciklama: "Les agents trouvent aussi les souvenirs de vos autres projets.",

  kapaliGelir: "désactivé par défaut",
  otomatik: "Fusion automatique",
  otomatikAciklama:
    "Une fois par jour au plus, un modèle réunit les souvenirs semblables en un seul.",
  otomatikUyari:
    "Une fois activée, les souvenirs sont envoyés à un modèle, ce qui consomme des tokens.",
  ajan: "Modèle de fusion",
  ajanAciklama:
    "Les souvenirs sont envoyés à ce modèle. Si vous choisissez une autre IA, la fusion se désactive et vous devez la réactiver.",
  sinir: "Limite quotidienne",
  sinirAciklama:
    "La fusion s’arrête à la limite. Un passage à l’usage inconnu compte comme s’il l’avait épuisée.",
  gundeEnCok: (tutar) => `${tutar} par jour au plus`,
  asillari: "Originaux des souvenirs fusionnés",
  asillariAciklama:
    "Ils vont aux archives. Si c’est désactivé, ils sont supprimés et la fusion ne peut pas être annulée.",
  denetle: "Vérifier maintenant",
  lint: "Souvenirs semblables ou dépassés",
  lintAciklama:
    "Trouve, sur cet ordinateur, les souvenirs qui disent la même chose ou citent un fichier absent du projet.",
  yalnizOneri: "suggère seulement",
  bulguYok: "Aucun souvenir semblable ou dépassé.",
  benzer: "Disent peut-être la même chose",
  dosyaYok: (yol) => `Absent du projet : ${yol}`,

  gunluk: "Journal d’audit",
  bugunOlay: (sayi) => `aujourd’hui · ${adet(sayi, "événement", "événements")}`,
  gunlukYok: "Aucun événement pour l’instant.",
  ne: {
    onerdi: (ad) => `${ad} a proposé`,
    okudu: (ad) => `${ad} a lu`,
    kaydettin: "Vous avez enregistré",
    reddettin: "Vous avez refusé",
    sildin: "Vous avez supprimé",
    getirdin: "Vous avez rétabli",
    birlestirdin: "Vous avez fusionné",
    geriAldin: "Vous avez annulé une fusion",
    denetim: "Vérification",
    birlestirme: "Fusion",
    yedek: "Depuis une sauvegarde",
  },
  ayrinti: {
    bekliyor: "attend votre accord",
    okunan: (sayi) => `${souvenirs(sayi)}, comme données`,
    sir: "contenait un secret, non écrit",
    uzun: "trop long, non écrit",
    cok: "trop de propositions, non écrit",
    arsive: (sayi) => `${souvenirs(sayi)} aux archives`,
    arsivden: (sayi) => `${souvenirs(sayi)} de retour des archives`,
    bulgu: (sayi) => `${adet(sayi, "suggestion", "suggestions")}, aucun souvenir modifié`,
    soruldu: "un modèle a été interrogé",
    oneri: (sayi) => `${adet(sayi, "proposition", "propositions")}`,
    tutarYok: "coût inconnu",
    cevapYok: "le modèle n’a pas répondu",
    sinir: "arrêt à la limite du jour",
    yenidenOnay: (sayi) =>
      `${adet(sayi, "souvenir attend", "souvenirs attendent")} de nouveau votre accord`,
  },

  acmaBasligi: "Activer la fusion automatique",
  acmaRiski:
    "Une fois activée, un modèle lit les souvenirs et propose de réunir les semblables en un seul. Cela consomme des tokens jusqu’à la limite quotidienne, et le texte fusionné peut différer des originaux.",
  koruma: "Protections",
  korumaOnay: "Un souvenir fusionné n’est pas écrit sans votre accord",
  korumaArsiv: "Les originaux vont aux archives, ils ne sont pas supprimés",
  korumaSinir: "Elle s’arrête à la limite quotidienne",
  korumaGunluk: "Chaque fusion est inscrite au journal d’audit",
  ac: "Activer",

  silBasligi: "Supprimer le souvenir",
  silAciklama:
    "Le texte est aussi effacé de la base de Phoenix et ne peut pas être récupéré. Le journal dit seulement que vous avez supprimé un souvenir. Vos sauvegardes antérieures et ce que l’agent a écrit dans le chat ne changent pas.",

  degisti: "Le souvenir a changé entre-temps ; la liste a été actualisée.",
  yapilamadi: "Cela n’a pas fonctionné",
  sohbetOnerisi: "Souvenir proposé",
  sohbetKaydedildi: "Enregistré dans la mémoire",
  sohbetYok: "Cette proposition n’est pas dans la mémoire",
  politika: "La politique ferme la mémoire aux agents.",
  acikMi: (acik) => `Mémoire des agents : ${acik ? "activée" : "désactivée"}`,
};
