import type { DosyaMetinleri } from "./tr";

export const fr: DosyaMetinleri = {
  dosyalar: "Fichiers",
  degisenDosyalar: "Fichiers modifiés",
  dosyaSayisi: (n) => (n <= 1 ? `${n} fichier` : `${n} fichiers`),
  degisiklikSayisi: (n) => (n <= 1 ? `${n} changement` : `${n} changements`),
  degisti: "a changé",
  turler: {
    added: "ajouté",
    modified: "modifié",
    removed: "supprimé",
    renamed: "renommé ou déplacé",
  },
  gizliNotu: "Le contenu des fichiers secrets n’est pas affiché.",
  ilkDosyalar: (gosterilen, hepsi) =>
    `Seuls les ${gosterilen} premiers fichiers sur ${hepsi} sont affichés.`,
  dalsiz: "sur aucune branche",
  ileride: (n) => `${n} en avance`,
  geride: (n) => `${n} en retard`,
  commitOnde: (n) => (n <= 1 ? `${n} commit d’avance` : `${n} commits d’avance`),
  worktreeSayisi: (n) => (n <= 1 ? `${n} worktree` : `${n} worktrees`),
  worktreeAdedi: (n) => `worktree: ${n}`,
  okunuyor: "Lecture des fichiers modifiés…",
  projeYok: "Choisissez d’abord un dossier de projet pour voir ses fichiers modifiés.",
  depoDegil:
    "Ce dossier n’est pas un dépôt git. Les fichiers modifiés ne peuvent être affichés que pour un dépôt git.",
  okunamadi: "Impossible de lire les fichiers modifiés. Phoenix réessaie dans quelques secondes.",
  eskiOlabilir: "La dernière lecture a échoué ; l’affichage n’est peut-être plus à jour.",
  degisiklikYok: "Aucun fichier n’a changé depuis le dernier commit.",
  daldanBeriYok: (dal) => `Aucun fichier n’a changé depuis la séparation de ${dal}.`,
  dosyaSec: "Choisissez un fichier pour voir ses différences et son historique.",
  farkOkunuyor: "Lecture des différences…",
  farkOkunamadi: "Impossible de lire les différences. Phoenix réessaie dans quelques secondes.",
  artikDegismemis: "Ce fichier n’a plus de changements.",
  ikili: "Ce fichier n’est pas du texte ; ses lignes ne peuvent pas être comparées.",
  uzun: "Les différences sont très longues ; seule une partie est affichée.",
  satirYok: "Aucune ligne modifiée à afficher.",
  eskiYeri: (yol) => `Ancien emplacement : ${yol}`,
  gecmis: "Historique du fichier",
  gecmisYok:
    "Aucun agent n’a été vu en train d’ouvrir ou de modifier ce fichier. Les changements faits par des commandes n’apparaissent pas ici.",
  worktreeler: "Worktrees",
  acikOturum: (n) => (n <= 1 ? `${n} session ouverte` : `${n} sessions ouvertes`),
  dal: "Branche",
  ajan: "Agent",
  yol: "Chemin",
  durum: "État",
  projeKlasoru: "Dossier du projet",
  oturumAcik: "session ouverte",
  oturumYok: "aucune session",
  kaldir: "Retirer",
  worktreeKaldir: (ad) => `Retirer : ${ad}`,
  sandboxDegil: "Un worktree n’est pas un bac à sable (sandbox).",
  kaldirilsinMi: "Retirer ce worktree ?",
  kapat: "Fermer",
  dalKalir: { once: "La branche", sonra: "est conservée" },
  dalYok: "Ce worktree n’est sur aucune branche",
  kaydedilmemis: (n) =>
    n <= 1
      ? `${n} changement non enregistré : un point de contrôle est créé d’abord`
      : `${n} changements non enregistrés : un point de contrôle est créé d’abord`,
  kaydedilmemisBilinmiyor:
    "Impossible de compter les changements non enregistrés ; s’il y en a, un point de contrôle est créé d’abord",
  acikKaldirilamaz: "Un worktree dont une session est ouverte ne peut pas être retiré.",
  iptal: "Annuler",
  kaldiriliyor: "Retrait en cours…",
  engeller: {
    in_use: "Non retiré : une session y est ouverte. Arrêtez d’abord la session.",
    unsaved_files:
      "Non retiré : des fichiers absents de tout point de contrôle seraient perdus. Déplacez-les d’abord ailleurs :",
    linked_folders:
      "Non retiré : il contient des liens vers d’autres dossiers, dont le contenu pourrait aussi être supprimé. Retirez d’abord ces liens :",
    loose_commits:
      "Non retiré : des commits qui ne sont sur aucune branche seraient perdus. Placez-les d’abord sur une branche.",
  },
  kaldirilamadi: (neden) => `Impossible de retirer le worktree : ${neden}`,
  dahaVar: (n) => `et ${n} de plus`,
  ciGecti: "CI réussie",
  farkiAc: "Ouvrir les différences",
};
