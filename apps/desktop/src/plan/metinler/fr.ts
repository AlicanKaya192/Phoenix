import type { PlanMetinleri } from "./tr";

const adimlar = (sayi: number) => (sayi === 1 ? "1 étape" : `${sayi} étapes`);

export const fr: PlanMetinleri = {
  oncePlan: "Demander d'abord un plan",
  planIsteme: "Ne plus demander de plan",
  bekliyor: "Plan · en attente d'approbation",
  degisti: "Le plan a changé, nouvelle approbation nécessaire",
  onaylandi: "Plan approuvé",
  reddedildi: "Plan refusé",
  onaylanmadi: "Plan non approuvé",
  geriCekildi: "Plan devenu caduc",
  adimSayisi: adimlar,
  oncekiGecersiz: "L'approbation précédente n'est plus valable.",
  degistirilemedi: "La demande de plan n'a pas pu être modifiée ; elle reste inchangée.",
  reddet: "Refuser",
  onayla: "Approuver",
  yenidenOnayla: "Approuver à nouveau",
  ozetKaydedilir: "À l'approbation, un résumé du plan est enregistré.",
  adimdanSonrasi: (no) =>
    `Jusqu'à la nouvelle approbation, l'étape ${no} et les suivantes ne s'exécutent pas.`,
  kabuk:
    "L'approbation autorise seulement l'écriture dans les fichiers nommés par les étapes. Les commandes shell ne peuvent pas être rattachées à une étape : sans règle d'autorisation de votre part, toute commande qui fait plus que lire vous est soumise, même avec le réglage le plus souple.",
  dosyaYazmaz: "n'écrit aucun fichier",
  klasorunTamami: "tout le dossier",
  onaylananOzet: (saat) => `Résumé approuvé · ${saat}`,
  isaret: { added: "ajoutée", removed: "retirée", finished: "terminée" },
  onayAyraci: (sayi) => `Plan approuvé · ${adimlar(sayi)} · résumé enregistré`,
  adim: (no) => `Étape ${no}`,
  adimBitti: (no) => `Étape ${no} terminée`,
  onaysiz: "non approuvé, non exécuté",
  ac: "Ouvrir",
  kapat: "Fermer le plan",
  acik: "Ouvert à droite",
  belge: {
    baslik: "Plan",
    adimlar: "Étapes",
    cikarilan: "Étapes retirées",
    no: "N°",
    adim: "Étape",
    dosyalar: "Fichiers",
    durum: "État",
  },
  ipucu: {
    isteniyor: (proje) =>
      `${proje} · un plan est demandé d'abord · les étapes non approuvées ne s'exécutent pas`,
    izliyor: (proje) =>
      `${proje} · lié au plan de la session principale · les étapes non approuvées ne s'exécutent pas`,
    bekliyor: (proje) =>
      `${proje} · plan en attente d'approbation · les étapes non approuvées ne s'exécutent pas`,
    yeniden: (proje) =>
      `${proje} · plan en attente d'une nouvelle approbation · les étapes non approuvées ne s'exécutent pas`,
  },
};
