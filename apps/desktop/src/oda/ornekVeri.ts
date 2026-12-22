/*
 * The design's sample data for the control room (ekranlar.py `room`), shown
 * only in the design-data mode. Sample content stays in Turkish.
 */
import type { EkipVerisi } from "./EkipGrafigi";
import { KULLANICI } from "./ekip";
import type { Etkinlik, OdaAjani, OdaMesaji } from "./odaDurumu";

const saat = (dakika: number, saniye: number) =>
  new Date(2026, 11, 17, 14, dakika, saniye).getTime();

export const PROJE = "Odyssey · fix/derse-don-konumu";
export const SINIR = 4;

export const AJANLAR: OdaAjani[] = [
  {
    kimlik: "claude",
    ajan: "claude",
    ad: null,
    alt: "planlayıcı · inceleyici",
    model: "Opus 5.5",
    durum: "sirada",
    simdi: "Codex'in farkını inceleyecek",
    sessizDakika: null,
    baglam: { yuzde: 41, kullanilan: 82_400, pencere: 200_000 },
    turBasladiMs: null,
  },
  {
    kimlik: "codex",
    ajan: "codex",
    ad: null,
    alt: "uygulayıcı",
    model: "gpt-5-codex",
    durum: "izin",
    simdi: "pytest tests/test_geri_tusu.py",
    sessizDakika: null,
    baglam: { yuzde: 23, kullanilan: 61_000, pencere: 258_400 },
    turBasladiMs: saat(51, 51),
  },
  {
    kimlik: "belgeci",
    ajan: "claude",
    ad: "Belgeci",
    alt: "Claude",
    model: "Sonnet 5.5",
    durum: "sessiz",
    simdi: "CHANGELOG.md · 2.1.1 taslağı",
    sessizDakika: 5,
    baglam: { yuzde: 12, kullanilan: 24_100, pencere: 200_000 },
    turBasladiMs: null,
  },
  {
    kimlik: "yerel",
    ajan: "yerel",
    ad: "Yerel",
    alt: "sohbet",
    model: "qwen3-coder:30b",
    durum: "bosta",
    simdi: "Ollama · 127.0.0.1:11434",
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
  kenarlar: [
    { kimden: KULLANICI, kime: "claude", tur: "gorev", sayi: 1 },
    { kimden: "claude", kime: "codex", tur: "devir", sayi: 3 },
    { kimden: "codex", kime: "claude", tur: "devir", sayi: 2 },
    { kimden: "claude", kime: "belgeci", tur: "devir", sayi: 1 },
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
