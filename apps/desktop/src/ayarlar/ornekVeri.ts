/*
 * The settings pages' sample data (v6a.py `hesaplar`, v3b.py `general_page` and
 * `look_page`, v4b.py `komut_kurallari` and `hakkinda`), shown only in the design-data
 * mode. It is sample content, not interface text, so it stays in Turkish.
 */
import type { AdaSecimi } from "../ada/AdaSaglayici";
import { VARSAYILAN_ADA } from "../ada/adaAyari";
import type { Gorunum } from "../gorunum/GorunumSaglayici";
import { VARSAYILAN_GORUNUM } from "../gorunum/gorunumAyari";
import type { Kota } from "../kullanim/kota";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { CodexAccess } from "../protokol/uretilen/CodexAccess";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { QuotaWindow } from "../protokol/uretilen/QuotaWindow";
import type { KuralSatiri } from "./KomutKurallari";

export const ADA: AdaSecimi = {
  ayar: VARSAYILAN_ADA,
  onDegistir: () => {},
  sorDurumu: "held",
  ekler: {
    izle: async () => {},
    kopyala: async () => {},
    programlar: async () => ["Discord", "Telegram", "WhatsApp"],
  },
};

export const GORUNUM: Gorunum = {
  ayar: VARSAYILAN_GORUNUM,
  azHareket: true,
  onDegistir: () => {},
  onAzHareket: () => {},
};

/** The moment the sample accounts are seen at. */
export const HESAP_SIMDI = new Date(2026, 11, 22, 14, 54);
const SAAT_MS = 3_600_000;

export const HESAPLAR: Partial<Record<AjanTuru, string>> = {
  claude: "2.1.332 · CLI girişi · Max",
  codex: "0.179.0 · ChatGPT girişi",
};
export const GEMINI = {
  ajan: "gemini",
  ad: "Gemini CLI",
  alt: "kurulu değil · ACP ile bağlanır",
} as const;

export const HESAP_RAPORLARI: AgentReport[] = [
  { agent: "claude", state: { status: "ready" }, version: "2.1.332" },
  { agent: "codex", state: { status: "ready" }, version: "0.179.0" },
];

function pencere(name: string, utilization: number, dk: number, yenilenme: Date): QuotaWindow {
  return { name, utilization, resets_at_ms: yenilenme.getTime(), duration_mins: dk };
}

const HAFTA_DK = 10_080;
const CLAUDE_HAFTASI = new Date(2026, 11, 25, 9, 0);

/** Codex has reported nothing yet. */
export const KOTALAR: ReadonlyMap<AjanTuru, Kota> = new Map([
  [
    "claude",
    {
      anMs: HESAP_SIMDI.getTime(),
      pencereler: [
        pencere("five_hour", 45, 300, new Date(2026, 11, 22, 19, 40)),
        pencere("seven_day", 31, HAFTA_DK, CLAUDE_HAFTASI),
      ],
    },
  ],
]);

/** Claude is near its limit; Codex reported one window, a while ago. */
export const DOLAN_KOTALAR: ReadonlyMap<AjanTuru, Kota> = new Map([
  [
    "claude",
    {
      anMs: HESAP_SIMDI.getTime(),
      pencereler: [
        pencere("five_hour", 86, 300, new Date(2026, 11, 22, 15, 40)),
        pencere("seven_day", 52, HAFTA_DK, CLAUDE_HAFTASI),
      ],
    },
  ],
  [
    "codex",
    {
      anMs: HESAP_SIMDI.getTime() - 2 * SAAT_MS,
      pencereler: [pencere("primary", 38, HAFTA_DK, new Date(2026, 11, 28, 10, 0))],
    },
  ],
]);

export const YEREL_MODELLER: LocalModels = {
  find: true,
  locked_by_policy: false,
  models: [
    {
      id: "ollama/qwen3-coder:30b",
      server: "ollama",
      address: "127.0.0.1:11434",
      name: "qwen3-coder:30b",
      size_bytes: 18e9,
      parameters: "30.5B",
      quantization: "Q4_K_M",
      enabled: true,
    },
    {
      id: "lm_studio/deepseek-r1-distill-qwen-14b",
      server: "lm_studio",
      address: "127.0.0.1:1234",
      name: "deepseek-r1-distill-qwen-14b",
      size_bytes: 9e9,
      parameters: "14.8B",
      quantization: "Q4_K_M",
      enabled: true,
    },
  ],
};

export const AYNI_ANDA = 4;
export const COK_AJAN = 9;
export const DEVIR_ADIMI = 8;

export const KURALLAR: KuralSatiri[] = [
  { pattern: "pytest *", decision: "allow", kapsam: "Odyssey" },
  { pattern: "git push *", decision: "ask", kapsam: "Tüm projeler" },
  { pattern: "git reset --hard *", decision: "deny", kapsam: "Tüm projeler" },
  { pattern: "Remove-Item -Recurse *", decision: "deny", kapsam: "Tüm projeler" },
  { pattern: "npm run *", decision: "ask", kapsam: "Odyssey" },
];
export const DENENEN_KOMUT = "git push origin main";
export const ESLESEN_KALIP = "git push *";

export const SURUM = "0.4.0";
export const SON_DENETIM = "bugün 14:20";

/** Codex as the design's frame of a loosened setting draws it. */
export const GEVSEK_CODEX: CodexAccess = {
  approval: "when_needed",
  write_scope: "project_folder",
};
