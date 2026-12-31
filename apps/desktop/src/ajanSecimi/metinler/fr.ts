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
  cabaAciklama:
    "Plus d’effort donne des réponses plus complètes, mais prend plus de temps et consomme vos limites plus vite.",
  cokHarcar: "consomme beaucoup",
  dahaFazla: "Plus de modèles",
  geri: "Retour",
  degistirilemedi: "Impossible de changer de modèle ; la conversation continue comme avant.",
  calisiyor: (ad) =>
    `${ad} travaille. Vous pourrez changer d’agent quand il aura fini ou que vous l’aurez arrêté.`,
  yeniModel: {
    cikti: (model) => `Nouveau modèle : ${model}`,
    degisti: (model) => `Le modèle par défaut a changé : ${model}`,
    aciklama: (ajan, eski) =>
      `Les nouvelles conversations avec ${ajan} l’utilisent désormais. Avant : ${eski}`,
    kapat: "Fermer l’avis",
  },
  cabaVarsayilan: "Par défaut",
  cabalar: {
    none: "Aucun",
    minimal: "Minimal",
    light: "Léger",
    low: "Faible",
    medium: "Moyen",
    high: "Élevé",
    extra: "Extra",
    extraHigh: "Très élevé",
    max: "Maximal",
    ultra: "Ultra",
  },
};
