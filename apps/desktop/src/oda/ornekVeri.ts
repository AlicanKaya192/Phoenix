/*
 * The design's sample data for the control room (ekranlar.py `room`), shown
 * only in the design-data mode. Sample content stays in Turkish.
 */

import type { ComputerUsage } from "../protokol/uretilen/ComputerUsage";
import { type EkipVerisi, KULLANICI } from "./ekip";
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
    turBasladiMs: saat(51, 51),
  },
  {
    kimlik: "belgeci",
    klasor: KLASOR,
    ajan: "claude",
    ad: "Belgeci",
    alt: "Claude",
    model: "Sonnet 5.5",
    durum: "sessiz",
    simdi: "CHANGELOG.md · 2.1.1 taslağı",
    arac: "edit",
    dosyalar: [
      { yol: "CHANGELOG.md", eylem: "duzenledi", anMs: saat(54, 2) },
      { yol: "README.md", eylem: "okudu", anMs: saat(50, 10) },
    ],
    sessizDakika: 5,
    baglam: { yuzde: 12, kullanilan: 24_100, pencere: 200_000 },
    turBasladiMs: null,
  },
  {
    kimlik: "yerel",
    klasor: KLASOR,
    ajan: "yerel",
    ad: "Yerel",
    alt: "sohbet",
    model: "qwen3-coder:30b",
    durum: "bosta",
    simdi: "Ollama · 127.0.0.1:11434",
    arac: null,
    dosyalar: [],
    sessizDakika: null,
    baglam: null,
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
    ajan: "claude",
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
