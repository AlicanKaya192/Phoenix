import type { CodexIzinMetinleri } from "./tr";

export const fr: CodexIzinMetinleri = {
  grupNotu: "Phoenix ne peut pas contrôler ce que Codex ne demande pas",
  neZamanSorsun: "Quand Codex demande",
  nereyeYazabilsin: "Où Codex peut écrire",
  onay: {
    every_action: {
      ad: "Demander avant chaque action",
      aciklama: "Te demande avant d'exécuter une commande ou de modifier un fichier.",
    },
    when_needed: {
      ad: "Demander si nécessaire",
      aciklama: "Codex décide quand demander ; certaines actions ne sont pas demandées.",
    },
    never: {
      ad: "Ne jamais demander",
      aciklama: "Aucune action ne t'est demandée ; Phoenix ne peut pas la contrôler non plus.",
    },
  },
  yazma: {
    read_only: {
      ad: "Lecture seule",
      aciklama: "Lit les fichiers sans pouvoir en modifier aucun.",
    },
    project_folder: {
      ad: "Écrire dans le dossier du projet",
      aciklama: "Modifie uniquement le dossier du projet sélectionné.",
    },
    everywhere: {
      ad: "Écrire partout",
      aciklama: "Peut modifier tous les dossiers auxquels tu as accès sur cet ordinateur.",
    },
  },
  varsayilan: "par défaut",
  varsayilanaDon: "Revenir au réglage par défaut",
  kabukNotu: (secenek) => `Sauf Codex : « ${secenek} » est sélectionné plus bas.`,
  uyariSatiri: "Avertissement d'assouplissement",
  uyariSatiriAciklama: (secenek) =>
    `Désactivé pour « ${secenek} ». Si tu l'actives, il s'affichera de nouveau quand tu choisiras cette option.`,
  uyariyiAc: "Réactiver l'avertissement",
  gevsetme: {
    when_needed: {
      baslik: "Laisser Codex demander moins ?",
      ne: "Avec ce réglage, Codex décide lui-même quelles actions il te soumet.",
      risk: "Dans les essais de Phoenix, certaines commandes et modifications de fichiers se sont exécutées avec ce réglage sans jamais passer par une carte d'approbation. Phoenix ne peut pas contrôler une action qui n'est pas demandée : tes règles d'interdiction et l'avertissement sur les commandes destructrices ne s'appliquent pas non plus.",
    },
    never: {
      baslik: "Laisser Codex ne jamais demander ?",
      ne: "Codex exécute les commandes et modifie les fichiers sans te demander.",
      risk: "Aucune action ne passe par une carte d'approbation et Phoenix n'en contrôle aucune : tes règles d'interdiction et l'avertissement sur les commandes destructrices ne s'appliquent pas non plus. Tu ne vois une mauvaise commande qu'après son exécution.",
    },
    everywhere: {
      baslik: "Laisser Codex écrire partout ?",
      ne: "Codex peut aussi modifier des fichiers hors du dossier du projet.",
      risk: "Cela comprend tes documents, tes fichiers de réglages et tes autres projets. Une modification hors du projet ne peut pas être annulée depuis l'historique Git du projet.",
    },
  },
  degismeyenler: "Ce qui ne change pas",
  sorulanOnaydanGecer: "Chaque action que Codex te soumet passe toujours par ton approbation",
  yazmaYeriDegismez: "L'endroit où Codex peut écrire ne change pas",
  komutlarGorunur: "Les commandes exécutées apparaissent toujours dans la discussion",
  sormaZamaniDegismez: "Le moment où Codex demande ne change pas",
  geriDonebilirsin: (secenek) =>
    `Tu peux revenir au réglage par défaut à tout moment : « ${secenek} »`,
  birDahaGosterme: "Ne plus afficher cet avertissement",
  birDahaGostermeAciklama:
    "Seulement pour cette option. Tu peux le réactiver depuis la page de sécurité.",
  iptal: "Annuler",
  yineDeDegistir: "Changer quand même",
  kapat: "Fermer",
};
