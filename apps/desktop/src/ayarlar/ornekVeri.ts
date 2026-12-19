/*
 * The settings pages' sample data (v3.py `accounts_page`, v3b.py `general_page` and
 * `look_page`, v4b.py `komut_kurallari` and `hakkinda`), shown only in the design-data
 * mode. It is sample content, not interface text, so it stays in Turkish.
 */
import type { HesapSatiri } from "./HesaplarSayfasi";
import type { KuralSatiri } from "./KomutKurallari";

/** Language names are written in their own language, whatever the interface speaks. */
export const DILLER = [
  { deger: "tr", ad: "Türkçe" },
  { deger: "en", ad: "English" },
] as const;

export const YAZI_BOYUTU = 40;
export const KOD_YAZI_TIPI = "JetBrains Mono";

export const HESAPLAR: HesapSatiri[] = [
  {
    harf: "C",
    renk: "var(--claude)",
    ad: "Claude Code",
    surum: "2.1.x · resmî CLI",
    giris: "CLI girişi · Max",
    durum: "ok",
    durumMetni: "Giriş yapıldı",
    terminalDugmesi: null,
  },
  {
    harf: "Cx",
    renk: "var(--codex)",
    ad: "Codex CLI",
    surum: "0.13x · resmî CLI",
    giris: "ChatGPT girişi",
    durum: "ok",
    durumMetni: "Giriş yapıldı",
    terminalDugmesi: null,
  },
  {
    harf: "G",
    renk: "var(--muted)",
    ad: "Gemini CLI",
    surum: "kurulu değil",
    giris: "ACP ile bağlanır",
    durum: "idle",
    durumMetni: "Kur",
    terminalDugmesi: null,
  },
];

export const YEREL_MODELLER = [
  { ad: "qwen3-coder:30b", kaynak: "Ollama · 127.0.0.1:11434", boyut: "18 GB", acik: true },
  { ad: "llama3.3:8b", kaynak: "Ollama", boyut: "4.9 GB", acik: false },
  {
    ad: "deepseek-r1-distill:14b",
    kaynak: "LM Studio · 127.0.0.1:1234",
    boyut: "9.0 GB",
    acik: false,
  },
];

export const AYNI_ANDA = 4;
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
