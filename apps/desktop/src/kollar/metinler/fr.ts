import type { KolMetinleri } from "./tr";

export const fr: KolMetinleri = {
  ac: "Ouvrir le fil",
  kapat: "Fermer le fil",
  durdur: "Arrêter le fil",
  gorev: "Le travail confié par la conversation",
  cevapGeldi: (b) => `« ${b} » a répondu`,
  surenler: (n) => (n === 1 ? "1 fil au travail" : `${n} fils au travail`),
  hepsi: "Les fils de cette conversation",
  panel: (b) => `Fil : ${b}`,
  yaz: "Écrire dans ce fil",
  gonder: "Envoyer",
  gitmedi: "Le message n’est pas arrivé au fil. Réessayez.",
  arac: { basladi: "A lancé un fil", bakti: "A consulté les fils" },
  haller: {
    calisiyor: "Travaille",
    onay: "Attend une autorisation",
    sira: "Attend son tour",
    askida: "Suspendu",
    bitti: "Terminé",
    hata: "En erreur",
    durduruldu: "Arrêté",
  },
};
