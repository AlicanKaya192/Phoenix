import type { FarkMetinleri } from "./tr";

export const en: FarkMetinleri = {
  degisiklikler: "Changes",
  sohbeteDon: "Back to the chat",
  farkiAc: "Open the diff",
  toplam: (dosya, satir) => `${dosya} ${dosya === 1 ? "file" : "files"} · ${satir}`,
  tur: { added: "new", modified: "changed", removed: "deleted", renamed: "moved" },
  okunuyor: "Reading the changes…",
  depoYok: "This folder is not a git repository, so its changes cannot be shown.",
  okunamadi: "The changes could not be read. Is git installed and the folder in place?",
  degisiklikYok: "No file has changed since the last commit.",
  gizli: "This file may hold keys or passwords; its content is not shown.",
  ikili: "Binary file; it has no lines.",
  satirYok: "Its content has not changed.",
  kisaltildi: "The diff is very long; part of it is not shown.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `Comment on deleted line ${no}` : `Comment on line ${no}`,
  satiraYaz: "Comment on this line",
  vazgec: "Cancel",
  ekle: "Add comment",
  sen: "You",
  duzenle: "Edit",
  sil: "Delete",
  yorumSayisi: (sayi) =>
    sayi === 0 ? "No comments" : sayi === 1 ? "1 comment" : `${sayi} comments`,
  yalnizcaYorumlar: "Only your comments go to the agent; the diff itself stays data.",
  gonder: (ajan) => `Send the comments to ${ajan}`,
  gonderilemedi: "The comments could not be sent; they are still here.",
  mesajBasligi: "User comment (on changed lines):",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, deleted line ${no}:` : `${dosya}, line ${no}:`,
};
