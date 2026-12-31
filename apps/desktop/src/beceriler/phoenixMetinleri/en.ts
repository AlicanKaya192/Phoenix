import type { PhoenixBeceriMetinleri } from "./tr";

export const en: PhoenixBeceriMetinleri = {
  baslik: "Phoenix skills",
  anlatim:
    "Claude, Codex and Gemini look here first and use their own program's skill when it isn't here. A skill you add takes effect in the next chat.",
  bos: "You haven't added a skill yet.",
  duzenle: "Edit",
  kaldir: "Remove",
  kaldirildi: "Removed. Its files are kept here:",
  yeni: "New skill",
  githubAra: "Search GitHub",
  hazirlar: "Ready-made skills",
  hazirAnlatim:
    "They come with Phoenix and are off. The ones you add are on. The skills for Blender, Unity and Unreal turn on by themselves when the program is on this computer; one you remove stays off.",
  ekle: "Add",
  eklendi: "Added",
  ad: "Name",
  adIpucu: "example-skill",
  neZaman: "When to use it",
  neZamanIpucu: "The agent picks the skill by this sentence",
  metin: "What to do",
  metinIpucu: "Write the steps",
  kaydet: "Save",
  vazgec: "Cancel",
  aramaKutusu: "Search GitHub for skills",
  aramaIpucu: "For example: changelog",
  ara: "Search",
  araniyor: "Searching GitHub…",
  aramaNotu: "The words you type go to GitHub, nothing else about you does.",
  baskasininMetni:
    "Other people wrote these and nobody has checked them. An agent follows the text of a skill you add, so read it first.",
  bulunamadi: "No matching skill found.",
  lisansYok: "no license stated",
  metniGor: "Show its text",
  metniGizle: "Hide its text",
  indirVeEkle: "Download and add",
  sayfasi: "Open its page on GitHub",
  gizliMetin:
    "Its text has invisible characters: an agent reads them but you can't see them. You can still add it.",
  yalnizProgram: "Only the program that reads this skill uses it.",
  phoenixeEkle: "Add to Phoenix",
  degismedi: "The skill wasn't added",
  kaldirilamadi: "The skill wasn't removed",
  aranamadi: "The search failed",
  dosya: (n) => (n === 1 ? "1 file" : `${n.toLocaleString("en")} files`),
  program: (n) =>
    `${n === 1 ? "1 program file" : `${n.toLocaleString("en")} program files`}; Phoenix runs none, and if an agent wants to, your permission settings decide.`,
  yildiz: (n) => (n === 1 ? "1 star" : `${n.toLocaleString("en")} stars`),
  sorun: {
    bad_name: "A name can only have small English letters, digits and hyphens.",
    empty: "Write when to use it and what to do.",
    taken: "Phoenix already has a skill with this name.",
    gone: "It is no longer there. Try again.",
    too_large: "Too large: 200 files and 5 MB at most.",
    link: "It contains a link to somewhere else or a file name that isn't accepted.",
    hidden_text: "Its text has invisible characters: an agent reads them but you can't see them.",
    unreachable: "Not all files could be downloaded. Check your connection and try again.",
    unwritable: "It couldn't be written to the disk.",
  },
  aramaSorunu: {
    no_words: "Type a word to search for.",
    no_answer: "GitHub didn't answer. Check your connection and try again.",
    too_many: "GitHub allows only so many searches a minute. Try again in a minute.",
  },
  hazir: {
    "clean-code": {
      ad: "Clean code",
      anlatim: "Names, small parts and what to leave alone when writing code",
    },
    "tests-first": {
      ad: "Tests first",
      anlatim: "Has a failing test written before a feature or a fix",
    },
    "find-the-cause": {
      ad: "Find the cause",
      anlatim: "Has the root cause found before anything is changed",
    },
    "review-a-change": {
      ad: "Review a change",
      anlatim: "Has a change reviewed in several passes, with proof",
    },
    "plan-first": {
      ad: "Plan first",
      anlatim: "Has a short plan with checkable steps written before big work",
    },
    "release-notes": {
      ad: "Release notes",
      anlatim: "Has the changes written from the user's point of view",
    },
    blender: { ad: "Blender", anlatim: "Has models, scenes and renders made in Blender" },
    unity: {
      ad: "Unity",
      anlatim: "Has scripts, scenes, tests and builds made in a Unity project",
    },
    unreal: {
      ad: "Unreal Engine",
      anlatim: "Has levels, objects and C++ made in an Unreal Engine project",
    },
  },
};
