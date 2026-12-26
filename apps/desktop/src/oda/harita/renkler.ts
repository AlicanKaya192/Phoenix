import type { AjanTuru } from "../../ortak/ajanlar";

/** The theme's colours as the canvas needs them: values, not names. */
export interface Renkler {
  surface: string;
  fg: string;
  muted: string;
  accent: string;
  accentFg: string;
  warn: string;
  err: string;
  ok: string;
  /** The bright end of the ember tones. */
  sicak: string;
  /** One ember tone per project, in turn. */
  kor: readonly string[];
  ajan: Record<AjanTuru, string>;
}

const KOR_SAYISI = 6;

/** The place of a project's tone; harita.css defines `--harita-kor-1` to `-6`. */
export function korSirasi(projeSirasi: number): number {
  return (projeSirasi % KOR_SAYISI) + 1;
}

export function renkleriOku(oge: Element): Renkler {
  const stil = getComputedStyle(oge);
  const oku = (ad: string) => stil.getPropertyValue(ad).trim();
  return {
    surface: oku("--surface"),
    fg: oku("--fg"),
    muted: oku("--muted"),
    accent: oku("--accent"),
    accentFg: oku("--accent-fg"),
    warn: oku("--warn"),
    err: oku("--err"),
    ok: oku("--ok"),
    sicak: oku("--harita-sicak"),
    kor: Array.from({ length: KOR_SAYISI }, (_, sira) => oku(`--harita-kor-${korSirasi(sira)}`)),
    ajan: {
      claude: oku("--claude"),
      codex: oku("--codex"),
      gemini: oku("--gemini"),
      plugin: oku("--accent"),
      local: oku("--local"),
    },
  };
}
