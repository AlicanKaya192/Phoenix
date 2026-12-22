import type { YardimMetinleri } from "./tr";

export const en: YardimMetinleri = {
  buNe: (ad) => `${ad}: what does this mean`,
  neyiDegistirir: "What it changes",
  kabukKomutlari: {
    ne: "The commands the agent runs in a terminal, such as tests, installs and git.",
    degisen:
      '"Ask every time" brings every command to you. "Don\'t ask for safe commands" lets commands that only read run unasked. "Don\'t ask" asks about none except those that look destructive; your deny rules still apply. Commands Codex does not ask about are outside this. Rules look at the command\'s text; they cannot see a command that reaches a file without naming it.',
  },
  dosyaYazma: {
    ne: "The agent creating or changing a file.",
    degisen:
      '"Ask every time" brings every change to you. "Free inside the project" lets ordinary project files through unasked; files outside it, settings and scripts are still asked.',
  },
  codexOnayi: {
    ne: "When Codex checks with you before it acts.",
    degisen:
      "An action it does not ask about never reaches Phoenix, so your permission rules do not apply there. A looser choice holds from your next message; a stricter one stops running work at once.",
  },
  codexYazma: {
    ne: "Where Codex can change files.",
    degisen:
      'While "Read only" is selected, file changes are refused. "Write anywhere" opens the rest of the computer too.',
  },
  sikiModAdi: "Strict mode",
  sikiMod: {
    ne: "Work started from the phone follows only the permission rules saved in Phoenix.",
    degisen: "The agent's own allow list does not count for this work. It cannot be turned off.",
  },
};
