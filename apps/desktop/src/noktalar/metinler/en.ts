import type { NoktaMetinleri } from "./tr";

export const en: NoktaMetinleri = {
  noktalar: "Checkpoints",
  sayi: (sayi) => (sayi === 1 ? "1 checkpoint" : `${sayi} checkpoints`),
  kapat: "Close the checkpoints",
  neden: {
    prompt: "after the prompt",
    tool: "after a tool",
    before_restore: "before going back",
    before_removal: "before removal",
    other: "by hand",
  },
  phoenix: "Phoenix",
  dosya: (sayi) => (sayi === 0 ? "no changes" : sayi === 1 ? "1 file" : `${sayi} files`),
  buNoktayaDon: "Go back to this point",
  onizleniyor: "Checking what would change…",
  aynisi: "The folder is already as it was at this point.",
  yeniNokta:
    "What is there now is kept as a new checkpoint first; nothing is deleted from the record.",
  gizliler: ".env and key files never go into checkpoints.",
  vazgec: "Cancel",
  geriYukle: "Restore",
  yukleniyor: "Restoring…",
  yuklendi: "Restored. What was there before is in the checkpoint at the top.",
  dokunulmadi: (sayi) =>
    sayi === 1
      ? "1 file was left alone: something no checkpoint holds is in its place."
      : `${sayi} files were left alone: something no checkpoint holds is in their place.`,
  mesgul: "An agent is working in this folder. Try again when its turn ends or after you stop it.",
  olmadi: "It could not be restored.",
  okunuyor: "Reading the checkpoints…",
  okunamadi: "The checkpoints could not be read.",
  bos: "No checkpoints yet. In a git repository one is taken after every message and every tool that changes files.",
};
