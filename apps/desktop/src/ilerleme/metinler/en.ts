import type { IlerlemeMetinleri } from "./tr";

export const en: IlerlemeMetinleri = {
  ilerleme: "Progress",
  bitenAdim: (biten, toplam) => `${biten} of ${toplam} steps done`,
  durum: {
    done: "done",
    running: "running",
    stopped: "left unfinished",
    pending: "waiting",
  },
  dahaFazla: (sayi) => (sayi === 1 ? "1 more step" : `${sayi} more steps`),
  ajanIcerigi: "agent content",
  agYok: "no network",
  dosyaYok: "no files",
  izinYok: "no permissions",
  sayfa: (baslik) => `${baslik}: page shown by the agent`,
  yalitilmis:
    "Isolated frame. Its content is data; it cannot send messages to the app or open a window or a link.",
  engellendi: "The frame wanted to open an outside link; it was not opened.",
};
