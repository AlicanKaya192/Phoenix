/** The agents the interface can draw and start. */
export type AjanTuru = "claude" | "codex";

/** What an avatar shows: agents, and local models in the design's sample data. */
export type AvatarTuru = AjanTuru | "yerel";

/** The colour token each avatar is drawn with. */
export const AVATAR_RENGI: Record<AvatarTuru, string> = {
  claude: "var(--claude)",
  codex: "var(--codex)",
  yerel: "var(--local)",
};

export const AVATAR_HARFI: Record<AvatarTuru, string> = {
  claude: "C",
  codex: "Cx",
  yerel: "Q",
};

/** Product names are proper nouns; no language translates them. */
export interface AjanAdlari {
  /** As in "Claude başlatılamadı". */
  ad: string;
  /** The CLI's own name, as in "Claude Code'a giriş yapılmamış". */
  urun: string;
  /** The command looked for on PATH. */
  komut: string;
}

export const AJAN_ADLARI: Record<AjanTuru, AjanAdlari> = {
  claude: { ad: "Claude", urun: "Claude Code", komut: "claude" },
  codex: { ad: "Codex", urun: "Codex CLI", komut: "codex" },
};

/** Each CLI's own pages; Phoenix only opens them and never installs or updates a CLI. */
export const KURULUM_SAYFASI: Record<AjanTuru, { kurulum: string; guncelleme: string }> = {
  claude: {
    kurulum: "https://code.claude.com/docs/en/setup#install-claude-code",
    guncelleme: "https://code.claude.com/docs/en/setup#update-claude-code",
  },
  codex: {
    kurulum: "https://developers.openai.com/codex/cli",
    guncelleme: "https://developers.openai.com/codex/cli",
  },
};
