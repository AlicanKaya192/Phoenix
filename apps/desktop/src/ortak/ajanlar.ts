import { DILLER, KAYNAK_DIL } from "../dil/dil";
import { ceviriler as eklentiCevirileri } from "../eklenti/metinler";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { ceviriler as yerelCeviriler } from "../yerel/metinler";

/**
 * The agents the interface can draw and start; `local` is a model on this computer, `plugin` the
 * agent a plugin brought, whose model names the plugin.
 */
export type AjanTuru = AgentKind;

/** Whether it is given Phoenix's own tools (`AgentKind::takes_tools` of the core). */
export const aracAlirMi = (ajan: AjanTuru | null | undefined): boolean =>
  ajan !== "local" && ajan !== "plugin";

/** Whether its program is there and the user is signed in to it. */
export const hazirMi = ({ state }: AgentReport): boolean =>
  state.status === "ready" || state.status === "version_untested";

/** The colour token each avatar is drawn with. */
export const AVATAR_RENGI: Record<AjanTuru, string> = {
  claude: "var(--claude)",
  codex: "var(--codex)",
  gemini: "var(--gemini)",
  local: "var(--local)",
  plugin: "var(--accent)",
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
function gorunenDil() {
  return DILLER.find((aday) => aday === document.documentElement.lang) ?? KAYNAK_DIL;
}

/**
 * Product names are proper nouns; no language translates them. A local model
 * and a plugin's agent belong to no product, so theirs speak the interface's language.
 */
export const AJAN_ADLARI: Record<AjanTuru, AjanAdlari> = {
  claude: { ad: "Claude", urun: "Claude Code", komut: "claude" },
  codex: { ad: "Codex", urun: "Codex CLI", komut: "codex" },
  gemini: { ad: "Gemini", urun: "Gemini (Antigravity)", komut: "agy" },
  local: {
    get ad() {
      return yerelCeviriler[gorunenDil()].ad;
    },
    get urun() {
      return yerelCeviriler[gorunenDil()].urun;
    },
    komut: "",
  },
  plugin: {
    get ad() {
      return eklentiCevirileri[gorunenDil()].ajan.ad;
    },
    get urun() {
      return eklentiCevirileri[gorunenDil()].ajan.urun;
    },
    komut: "",
  },
};

/**
 * Each CLI's own pages; Phoenix only opens them and never installs or updates
 * a CLI. A local model has no CLI, and a plugin comes with its own.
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
    kurulum: "https://antigravity.google/download",
    guncelleme: "https://antigravity.google/download",
  },
  local: { kurulum: "", guncelleme: "" },
  plugin: { kurulum: "", guncelleme: "" },
};
