/*
 * The design's sample data for the control room (ekranlar.py `room`), shown
 * only in the design-data mode. Sample content stays in Turkish.
 */

import type { AjanTuru } from "../ortak/ajanlar";
import type { ComputerUsage } from "../protokol/uretilen/ComputerUsage";
import { type EkipVerisi, KULLANICI } from "./ekip";
import type { Harcama } from "./harcama";
import type { Etkinlik, OdaAjani, OdaMesaji } from "./odaDurumu";

const saat = (dakika: number, saniye: number) =>
  new Date(2026, 11, 17, 14, dakika, saniye).getTime();

export const PROJE = "Odyssey · fix/derse-don-konumu";
export const SINIR = 4;
const KLASOR = "C:/kod/Odyssey";

export const AJANLAR: OdaAjani[] = [
  {
    kimlik: "claude",
    klasor: KLASOR,
    ajan: "claude",
    ad: null,
    alt: "planlayıcı · inceleyici",
    model: "Opus 5.5",
    durum: "sirada",
    simdi: "Codex'in farkını inceleyecek",
    arac: "file",
    dosyalar: [{ yol: "app/ders/oynatici.py", eylem: "okudu", anMs: saat(51, 58) }],
    sessizDakika: null,
    baglam: { yuzde: 41, kullanilan: 82_400, pencere: 200_000 },
    oran: null,
    turBasladiMs: null,
  },
  {
    kimlik: "codex",
    klasor: KLASOR,
    ajan: "codex",
    ad: null,
    alt: "uygulayıcı",
    model: "gpt-5-codex",
    durum: "izin",
    simdi: "pytest tests/test_geri_tusu.py",
    arac: "shield",
    dosyalar: [
      { yol: "tests/test_geri_tusu.py", eylem: "yazdi", anMs: saat(53, 30) },
      { yol: "app/ders/konum.py", eylem: "duzenledi", anMs: saat(52, 40) },
    ],
    sessizDakika: null,
    baglam: { yuzde: 23, kullanilan: 61_000, pencere: 258_400 },
    oran: { biten: 2, toplam: 5 },
    turBasladiMs: saat(51, 51),
  },
  {
    kimlik: "belgeci",
    klasor: KLASOR,
    ajan: "gemini",
    ad: "Belgeci",
    alt: "Gemini",
    model: "Gemini Hydrogen",
    durum: "sessiz",
    simdi: "CHANGELOG.md · 2.1.1 taslağı",
    arac: "edit",
    dosyalar: [
      { yol: "CHANGELOG.md", eylem: "duzenledi", anMs: saat(54, 2) },
      { yol: "README.md", eylem: "okudu", anMs: saat(50, 10) },
    ],
    sessizDakika: 5,
    baglam: { yuzde: 12, kullanilan: 24_100, pencere: 200_000 },
    oran: null,
    turBasladiMs: null,
  },
  {
    kimlik: "yerel",
    klasor: KLASOR,
    ajan: "local",
    ad: "Yerel",
    alt: "sohbet",
    model: "qwen3-coder:30b",
    durum: "bosta",
    simdi: "Ollama · 127.0.0.1:11434",
    arac: null,
    dosyalar: [],
    sessizDakika: null,
    baglam: null,
    oran: null,
    turBasladiMs: null,
  },
];

export const MESAJLAR: OdaMesaji[] = [
  {
    kimlik: "m-1",
    kimden: "claude",
    kime: "codex",
    metin: "Konumu (adım, satır, kaydırma) birlikte sakla; tests/test_geri_tusu.py ekle.",
    anMs: saat(52, 7),
  },
  {
    kimlik: "m-2",
    kimden: "codex",
    kime: "claude",
    metin: "Bitti: +9 −2 ve yeni test. pytest için kullanıcı onayı bekliyorum.",
    anMs: saat(53, 41),
  },
];

export const ETKINLIKLER: Etkinlik[] = [
  {
    kimlik: "e-1",
    anMs: saat(54, 5),
    ajan: "codex",
    ad: null,
    simge: "shield",
    eylem: "izinIstedi",
    hedef: "pytest tests/test_geri_tusu.py",
  },
  {
    kimlik: "e-2",
    anMs: saat(54, 2),
    ajan: "gemini",
    ad: "Belgeci",
    simge: "edit",
    eylem: "duzenledi",
    hedef: "CHANGELOG.md",
  },
  {
    kimlik: "e-3",
    anMs: saat(52, 7),
    ajan: "claude",
    ad: null,
    simge: "arrow",
    eylem: "devretti",
    hedef: "→ Codex",
  },
  {
    kimlik: "e-4",
    anMs: saat(51, 58),
    ajan: "claude",
    ad: null,
    simge: "file",
    eylem: "okudu",
    hedef: "app/ders/oynatici.py",
  },
];

export const EKIP: EkipVerisi = {
  simdi: () => new Date(saat(54, 5)),
  olayAnlari: () => [],
  kenarlar: [
    { kimden: KULLANICI, kime: "claude", tur: "gorev", sayi: 1 },
    { kimden: KULLANICI, kime: "codex", tur: "gorev", sayi: 1 },
    { kimden: "claude", kime: "codex", tur: "devir", sayi: 3, hal: "teslim" },
    { kimden: "codex", kime: "claude", tur: "devir", sayi: 2, hal: "teslim" },
    { kimden: "claude", kime: "belgeci", tur: "devir", sayi: 1, hal: "yolda" },
  ],
  ayrinti: (kimlik) =>
    kimlik === "codex"
      ? {
          mesajlar: MESAJLAR.map(({ metin }, sira) => ({
            kimlik: sira,
            kimden: sira === 0 ? "Claude" : "Codex",
            kime: sira === 0 ? "Codex" : "Claude",
            metin,
          })),
          kartlar: [
            {
              tur: "izin",
              istekKimligi: "p-1",
              parmakIzi: "ornek",
              arac: "commandExecution",
              girdi: { command: "pytest tests/test_geri_tusu.py -q" },
              risk: "normal",
              oturumKapsami: "pytest",
              karar: null,
              kaynak: null,
              telefonaGitti: false,
            },
          ],
        }
      : { mesajlar: [], kartlar: [] },
  izinYanitla: async () => {},
};

const GB = 1024 ** 3;
const surec = (kimlik: string, islemci: number, bellekGb: number, dk: number, sn: number) => ({
  session_id: kimlik,
  cpu_percent: islemci,
  memory_bytes: bellekGb * GB,
  processes: 1,
  running_for_ms: (dk * 60 + sn) * 1000,
});

/** v4b.py `oda_sistem`: a point every five seconds, drawn as a second-by-second line. */
const ISLEMCI = [22, 26, 24, 35, 41, 30, 28, 33, 38, 29, 27, 34, 31];
const GPU = [8, 10, 9, 14, 22, 18, 12, 16, 24, 20, 15, 17, 18];
const ADIM_SN = 5;
const arada = (degerler: number[], sn: number) => {
  const sira = Math.floor(sn / ADIM_SN);
  const bas = degerler[sira] ?? 0;
  return bas + (((degerler[sira + 1] ?? bas) - bas) * (sn % ADIM_SN)) / ADIM_SN;
};
export const OLCUMLER: ComputerUsage[] = Array.from({ length: 61 }, (_, sn) => ({
  cpu_percent: arada(ISLEMCI, sn),
  cores: 12,
  memory: { used_bytes: 13.7 * GB, total_bytes: 32 * GB },
  disk: { used_bytes: 612 * GB, total_bytes: 1024 * GB },
  gpus: [{ name: "NVIDIA GeForce RTX 5070", percent: arada(GPU, sn) }],
  agents: [
    surec("claude", 4, 0.4, 2, 36),
    surec("codex", 9, 0.3, 2, 14),
    surec("belgeci", 6, 0.3, 1, 8),
    surec("yerel", 0, 0.2, 41, 0),
  ],
}));

/** v4d.py `oda_kullanim`; the days' totals in thousands, today's split by model. */
export const HARCAMA_SIMDI = new Date(2026, 11, 18, 15, 0);
const BUGUN_MODELLER: [string, string, number, number | null][] = [
  ["claude", "claude-opus-5-5", 182, 4.1],
  ["codex", "gpt-5-codex", 141, null],
  ["gemini", "gemini-4-hydrogen", 58, null],
  ["claude", "claude-sonnet-5-5", 31, 0.7],
];
const ONCEKI_GUNLER = [96, 54, 288, 341, 276, 455];
const harcanan = (
  oturum: string,
  gun: number,
  model: string,
  bin: number,
  dolar: number | null,
) => ({
  session_id: oturum,
  at_ms: new Date(2026, 11, gun, 14).getTime(),
  models: [
    {
      model,
      input_tokens: bin * 800,
      cache_read_tokens: bin * 9_000,
      cache_write_tokens: 0,
      output_tokens: bin * 200,
      cost_micro_usd: dolar === null ? null : dolar * 1_000_000,
    },
  ],
  timing: { first_token_ms: null, model_ms: null },
});
export const HARCAMA: Harcama = {
  turlar: [
    ...ONCEKI_GUNLER.map((bin, sira) =>
      harcanan("claude", 12 + sira, "claude-opus-5-5", bin, bin / 50),
    ),
    ...BUGUN_MODELLER.map(([oturum, model, bin, dolar]) => harcanan(oturum, 18, model, bin, dolar)),
  ],
  kararlar: Array.from({ length: 13 }, (_, sira) => ({
    at_ms: new Date(2026, 11, 18, 14).getTime(),
    allowed: sira < 11,
  })),
};
/** The sample data of the design's speed figures (v5f.py `ISTEKLER`), newest first. */
const HIZ_SATIRLARI: [
  saat: [number, number, number],
  oturum: "claude" | "codex" | "gemini" | "local",
  model: string,
  ilkToken: number | null,
  tokenSn: number | null,
  onbellek: number,
  token: number,
][] = [
  [[14, 54, 5], "codex", "gpt-5-codex", null, null, 62, 3_200],
  [[14, 54, 2], "local", "qwen3-coder:30b", 400, 38, 0, 1_100],
  [[14, 53, 44], "claude", "claude-opus-5-5", 2_100, 58, 74, 6_800],
  [[14, 53, 39], "codex", "gpt-5-codex", null, null, 58, 4_500],
  [[14, 52, 7], "claude", "claude-opus-5-5", 2_400, 55, 81, 9_100],
  [[14, 51, 58], "gemini", "gemini-4-hydrogen", 1_100, 88, 69, 2_400],
  [[14, 51, 40], "local", "qwen3-coder:30b", 500, 41, 0, 900],
];
export const HIZ_HARCAMASI: Harcama = {
  turlar: HIZ_SATIRLARI.map(([saat, oturum, model, ilkToken, tokenSn, onbellek, token]) => {
    const yazilan = token / 4;
    const okunan = token - yazilan;
    return {
      session_id: oturum,
      at_ms: new Date(2026, 11, 18, ...saat).getTime(),
      models: [
        {
          model,
          input_tokens: okunan,
          cache_read_tokens: Math.round((okunan * onbellek) / (100 - onbellek)),
          cache_write_tokens: 0,
          output_tokens: yazilan,
          cost_micro_usd: null,
        },
      ],
      timing: {
        first_token_ms: ilkToken,
        model_ms: tokenSn === null ? null : Math.round((yazilan * 1_000) / tokenSn),
      },
    };
  }),
  kararlar: [],
};
export const hizinAjani = (oturum: string): AjanTuru => oturum as AjanTuru;
export const harcayanAjan = (oturum: string): AjanTuru => oturum as AjanTuru;
