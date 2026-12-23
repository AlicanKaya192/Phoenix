import type { SecimMetinleri } from "./tr";

export const fr: SecimMetinleri = {
  menu: "Agent et modèle",
  hazir: "prêt",
  denenmemis: "prêt · version non testée",
  giris: "connexion requise",
  kuruluDegil: "non installé",
  surumEski: "version non prise en charge",
  model: (n) => (n === 1 ? `${n} modèle` : `${n} modèles`),
  varsayilan: "par défaut",
  varsayilanModel: "Modèle par défaut",
  kendisiSecer: (cli) => `${cli} choisit lui-même`,
  cipVarsayilan: (ajan) => `${ajan} · modèle par défaut`,
  yenile: "Actualiser la liste",
  yukleniyor: (cli) => `${cli} fournit sa liste de modèles`,
  listeYok: "pas de liste",
  alinamadi: "Liste des modèles indisponible",
  alinamadiAciklama: (cli) =>
    `${cli} n’a pas fourni sa liste. Vous pouvez commencer avec le modèle par défaut.`,
  yenileniyor: "actualisation de la liste",
  yenilenemedi: "liste non actualisée",
  caba: "Effort",
  cabaVarsayilan: "Par défaut",
  cabalar: {
    none: "Aucun",
    minimal: "Minimal",
    low: "Faible",
    medium: "Moyen",
    high: "Élevé",
    xhigh: "Très élevé",
    max: "Maximal",
  },
};
