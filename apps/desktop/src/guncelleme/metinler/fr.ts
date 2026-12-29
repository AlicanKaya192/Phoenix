import type { GuncellemeMetinleri } from "./tr";

export const fr: GuncellemeMetinleri = {
  hazir: (surum) => `Phoenix ${surum} est prêt`,
  yenilikler: "Nouveautés",
  yeniliklerBaslik: (surum) => `Nouveautés de Phoenix ${surum}`,
  guncelle: "Mettre à jour",
  iniyor: (surum) => `Téléchargement de Phoenix ${surum}`,
  indiriliyor: (surum) => `Téléchargement de Phoenix ${surum}`,
  goster: "Afficher",
  bekliyor: (surum) => `Phoenix ${surum} sera installé quand les agents auront fini`,
  simdiKur: "Installer maintenant",
  guncellendi: (surum) => `Phoenix est passé à la version ${surum}`,
  yarim: (surum) => `Phoenix ${surum} n’a pas pu être installé`,
  yenidenDene: "Réessayer",
  kaldi: (sure) => `${sure} restantes`,
  imza: "Installé seulement après vérification de sa signature.",
  vazgec: "Annuler",
  arkada: "Continuer en arrière-plan",
  kuruluyor: (surum) => `Installation de Phoenix ${surum}`,
  kuruluyorAlt: "Phoenix se ferme puis se rouvre tout seul avec la nouvelle version.",
  calisiyor: (sayi) => (sayi === 1 ? `${sayi} agent travaille` : `${sayi} agents travaillent`),
  calisiyorAlt: "Phoenix redémarre pour l’installation.",
  bitince: "Installer quand les agents auront fini",
  onerilen: "conseillé",
  durdur: "Arrêter et installer maintenant",
  durdurAlt: "Un tour inachevé est enregistré et peut être repris plus tard.",
  kapat: "Fermer",
  enYeni: "Phoenix est à jour",
  bakiliyor: "Vérification…",
  ulasilamadi:
    "Impossible de vérifier s’il existe une nouvelle version. Vérifiez votre connexion internet.",
  neden: {
    unreachable:
      "La nouvelle version n’a pas pu être téléchargée. Vérifiez votre connexion internet.",
    not_ours: "Le fichier téléchargé n’est pas signé par Phoenix. Il n’a pas été installé.",
    stopped: "Le téléchargement s’est arrêté.",
    core_busy: "Les agents ne se sont pas arrêtés à temps. L’installation n’a pas commencé.",
    not_installed: "L’installation n’a pas pu démarrer.",
    no_permission:
      "Le téléphone n’autorise pas Phoenix à installer des applications. Autorisez-le sur la page ouverte, puis réessayez.",
  },
};
