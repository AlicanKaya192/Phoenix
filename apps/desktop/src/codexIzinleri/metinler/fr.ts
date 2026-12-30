import type { CodexIzinMetinleri } from "./tr";

export const fr: CodexIzinMetinleri = {
  grupNotu: "Phoenix ne peut pas contrôler ce que Codex ne demande pas",
  neZamanSorsun: "Quand Codex demande",
  nereyeYazabilsin: "Où Codex peut écrire",
  onay: {
    every_action: {
      ad: "Demander avant chaque action",
      aciklama: "Vous demande avant d'exécuter une commande ou de modifier un fichier.",
    },
    when_needed: {
      ad: "Demander si nécessaire",
      aciklama: "Codex décide quand demander ; certaines actions ne sont pas demandées.",
    },
    never: {
      ad: "Ne jamais demander",
      aciklama: "Aucune action ne vous est demandée ; Phoenix ne peut pas la contrôler non plus.",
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
      aciklama: "Peut modifier tous les dossiers auxquels vous avez accès sur cet ordinateur.",
    },
  },
  varsayilan: "par défaut",
  varsayilanaDon: "Revenir au réglage par défaut",
  kabukNotu: (secenek) => `Sauf Codex : « ${secenek} » est sélectionné plus bas.`,
  uyariSatiri: "Avertissement d'assouplissement",
  uyariSatiriAciklama: (secenek) =>
    `Désactivé pour « ${secenek} ». Si vous l'activez, il s'affichera de nouveau quand vous choisirez cette option.`,
  uyariyiAc: "Réactiver l'avertissement",
  gevsetme: {
    when_needed: {
      baslik: "Laisser Codex demander moins ?",
      ne: "Avec ce réglage, Codex décide lui-même quelles actions il vous soumet.",
      risk: "Dans les essais de Phoenix, certaines commandes et modifications de fichiers se sont exécutées avec ce réglage sans jamais passer par une carte d'approbation. Phoenix ne peut pas contrôler une action qui n'est pas demandée : vos règles d'interdiction et l'avertissement sur les commandes destructrices ne s'appliquent pas non plus.",
    },
    never: {
      baslik: "Laisser Codex ne jamais demander ?",
      ne: "Codex exécute les commandes et modifie les fichiers sans vous demander.",
      risk: "Aucune action ne passe par une carte d'approbation et Phoenix n'en contrôle aucune : vos règles d'interdiction et l'avertissement sur les commandes destructrices ne s'appliquent pas non plus. Vous ne voyez une mauvaise commande qu'après son exécution.",
    },
    everywhere: {
      baslik: "Laisser Codex écrire partout ?",
      ne: "Codex peut aussi modifier des fichiers hors du dossier du projet.",
      risk: "Cela comprend vos documents, vos fichiers de réglages et vos autres projets. Une modification hors du projet ne peut pas être annulée depuis l'historique Git du projet.",
    },
  },
  degismeyenler: "Ce qui ne change pas",
  sorulanOnaydanGecer: "Chaque action que Codex vous soumet passe toujours par votre approbation",
  yazmaYeriDegismez: "L'endroit où Codex peut écrire ne change pas",
  komutlarGorunur: "Les commandes exécutées apparaissent toujours dans la discussion",
  sormaZamaniDegismez: "Le moment où Codex demande ne change pas",
  geriDonebilirsin: (secenek) =>
    `Vous pouvez revenir au réglage par défaut à tout moment : « ${secenek} »`,
  birDahaGosterme: "Ne plus afficher cet avertissement",
  birDahaGostermeAciklama:
    "Seulement pour cette option. Vous pouvez le réactiver depuis la page de sécurité.",
  iptal: "Annuler",
  yineDeDegistir: "Changer quand même",
  kapat: "Fermer",
};
