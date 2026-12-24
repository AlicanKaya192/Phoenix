import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("en");
const adet = (sayi: number, tek: string) => `${s(sayi)} ${sayi === 1 ? tek : `${tek}s`}`;
const komut = (sayi: number) => adet(sayi, "command");
const beceri = (sayi: number) => adet(sayi, "skill");

export const en: BeceriMetinleri = {
  kutuphane: "Library",
  komutlar: "Commands",
  beceriler: "Skills",
  gosterilen: "Kind shown",
  komut: "Command",
  beceri: "Skill",
  kaynak: "Source",
  kapsam: "Scope",
  kullanici: "User",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Search commands and skills",
  araIpucu: "Name, description or path",

  tarama: "Library scan",
  saltOkur: "Scanning only reads; it changes no file.",
  sonTarama: (zaman) => `Last scan: ${zaman}`,
  yenidenTara: "Scan again",
  bakiliyor: "Looking through the folders…",
  projeler: "Project folders are those of the projects with a chat in Phoenix.",
  yalnizcaYerel:
    "Commands and skills come only from files on this computer. There is no download and no marketplace.",
  kisaltildi: "The list is shortened: the folders hold more files than Phoenix looks at.",
  bos: "No commands or skills found",
  bosAciklama:
    "Claude Code, Codex and Gemini read them from their own folders: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills and, in a project, .agents/skills. Put a file there and it shows up here.",
  komutYok: "No commands.",
  beceriYok: "No skills.",
  sonucYok: (aranan) => `Nothing matches “${aranan}”.`,

  sorun: {
    link: "A link to somewhere else; Phoenix does not follow links.",
    too_large: "Too large to open here.",
    not_text: "Cannot be read as text.",
    unreadable: "Cannot be read. You may not have permission for this file.",
    gone: "It is no longer there. Scan again.",
    read_only: "Marked as read-only; it cannot be changed.",
    unwritable:
      "It could not be written, or the old text could not be kept; the file is unchanged.",
  },
  taranamadi: "The folders could not be read",
  acilamadi: "The file could not be opened",
  farkAlinamadi: "The difference could not be shown",
  kaydedilemedi: "Not saved",

  yerelDosya: "local file only",
  metni: (ad) => `Text of ${ad}`,
  farkiGor: "See the difference",
  fark: "Difference before saving",
  farkEksik: (sayi) => `${adet(sayi, "line")} of the difference not shown.`,
  sirVar: (satir) =>
    `Line ${s(satir)} holds something that looks like a key or a password. Agents read this file; unless it has to be there, take it out before you save.`,
  kaydet: "Save",
  iptal: "Cancel",
  kaydedilmedi: "There are unsaved changes.",
  birak: "Discard changes",
  duzenlemeyeDon: "Keep editing",
  kaydedildi: "Saved. The old text is kept here:",
  degisti: "The file changed on disk meanwhile",
  degistiNeden: "Nothing was saved; the text you wrote is still here.",
  yeniHaliyleKarsilastir: "Compare with the new version",
};
