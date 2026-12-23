import { DILLER, KAYNAK_DIL } from "../dil/dil";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import { ceviriler as yerelCeviriler } from "../yerel/metinler";

/** The agents the interface can draw and start; `local` is a model on this computer. */
export type AjanTuru = AgentKind;

/** The colour token each avatar is drawn with. */
export const AVATAR_RENGI: Record<AjanTuru, string> = {
  claude: "var(--claude)",
  codex: "var(--codex)",
  gemini: "var(--gemini)",
  local: "var(--local)",
};

export const AVATAR_HARFI: Record<AjanTuru, string> = {
  claude: "C",
  codex: "Cx",
  gemini: "G",
  local: "Q",
};

export interface AjanAdlari {
  /** As in "Claude başlatılamadı". */
  ad: string;
  /** The CLI's own name, as in "Claude Code'a giriş yapılmamış". */
  urun: string;
  /** The command looked for on PATH. */
  komut: string;
}

/** `DilSaglayici` keeps the page's language the one the interface shows. */
function yerelMetinleri() {
  const dil = DILLER.find((aday) => aday === document.documentElement.lang) ?? KAYNAK_DIL;
  return yerelCeviriler[dil];
}

/**
 * Product names are proper nouns; no language translates them. A local model
 * belongs to no product, so its entry speaks the interface's language.
 */
export const AJAN_ADLARI: Record<AjanTuru, AjanAdlari> = {
  claude: { ad: "Claude", urun: "Claude Code", komut: "claude" },
  codex: { ad: "Codex", urun: "Codex CLI", komut: "codex" },
  gemini: { ad: "Gemini", urun: "Gemini CLI", komut: "gemini" },
  local: {
    get ad() {
      return yerelMetinleri().ad;
    },
    get urun() {
      return yerelMetinleri().urun;
    },
    komut: "",
  },
};

/**
 * Each CLI's own pages; Phoenix only opens them and never installs or updates
 * a CLI. A local model has no CLI, and the core never reports one for it.
 */
export const KURULUM_SAYFASI: Record<AjanTuru, { kurulum: string; guncelleme: string }> = {
  claude: {
    kurulum: "https://code.claude.com/docs/en/setup#install-claude-code",
    guncelleme: "https://code.claude.com/docs/en/setup#update-claude-code",
  },
  codex: {
    kurulum: "https://developers.openai.com/codex/cli",
    guncelleme: "https://developers.openai.com/codex/cli",
  },
  gemini: {
    kurulum: "https://geminicli.com/docs/get-started/installation",
    guncelleme: "https://geminicli.com/docs/get-started/installation",
  },
  local: { kurulum: "", guncelleme: "" },
};
