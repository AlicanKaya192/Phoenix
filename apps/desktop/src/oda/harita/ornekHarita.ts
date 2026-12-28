/*
 * The design's sample teams for the map (v6c-canli.html), shown only in the
 * design-data mode. Sample content stays in Turkish.
 */

import type { EkipVerisi, Kenar } from "../ekip";
import type { Eylem, OdaAjani } from "../odaDurumu";

const SIMDI_MS = new Date(2026, 11, 17, 14, 54, 5).getTime();
const DAKIKA_MS = 60_000;

type Kisi = Pick<OdaAjani, "ajan" | "model" | "arac" | "simdi"> & { dosyalar: string[] };

const OPUS = { ajan: "claude", model: "Opus 5.5" } as const;
const SONNET = { ajan: "claude", model: "Sonnet 5.5" } as const;
const CODEX = { ajan: "codex", model: "gpt-5-codex" } as const;
const GEMINI = { ajan: "gemini", model: "Gemini Hydrogen" } as const;
const YEREL = { ajan: "local", model: "qwen3-coder:30b" } as const;

const ROLLER = {
  Planlayıcı: {
    ...OPUS,
    arac: "file",
    simdi: "plan.md",
    dosyalar: ["plan.md", "README.md", "app/ana.py"],
  },
  Uygulayıcı: {
    ...CODEX,
    arac: "edit",
    simdi: "src/ana.py",
    dosyalar: ["src/ana.py", "src/durum.py", "tests/test_ana.py", "pyproject.toml"],
  },
  İnceleyici: {
    ...SONNET,
    arac: "file",
    simdi: "fark: 3 dosya",
    dosyalar: ["src/ana.py", "tests/test_ana.py", "CHANGELOG.md"],
  },
  Belgeci: {
    ...GEMINI,
    arac: "edit",
    simdi: "README.md",
    dosyalar: ["README.md", "CHANGELOG.md", "docs/kurulum.md"],
  },
  Testçi: {
    ...CODEX,
    arac: "term",
    simdi: "pytest -q",
    dosyalar: ["tests/test_ana.py", "tests/conftest.py"],
  },
  Kaşif: {
    ...YEREL,
    arac: "search",
    simdi: 'rg "konum" app/',
    dosyalar: ["app/ders/konum.py", "app/durum.py", "app/gezinme.py"],
  },
  Tasarımcı: {
    ...OPUS,
    arac: "edit",
    simdi: "stil/tema.css",
    dosyalar: ["stil/tema.css", "stil/kart.css"],
  },
  Yazar: {
    ...GEMINI,
    arac: "edit",
    simdi: "bolum-2.md",
    dosyalar: ["bolum-2.md", "bolum-1.md", "ozet.md"],
  },
  Kaynakçı: { ...YEREL, arac: "search", simdi: "kaynakca.bib", dosyalar: ["kaynakca.bib"] },
  Denetçi: {
    ...CODEX,
    arac: "file",
    simdi: "yazım denetimi",
    dosyalar: ["bolum-1.md", "bolum-2.md"],
  },
  Çevirmen: {
    ...YEREL,
    arac: "edit",
    simdi: "ozet-en.md",
    dosyalar: ["ozet-en.md", "sozluk.md"],
  },
} satisfies Record<string, Kisi>;

type Uye = [rol: keyof typeof ROLLER, durum: OdaAjani["durum"]];

const TAKIMLAR: [proje: string, uyeler: Uye[]][] = [
  [
    "Odyssey",
    [
      ["Planlayıcı", "calisiyor"],
      ["Uygulayıcı", "izin"],
      ["İnceleyici", "bosta"],
      ["Belgeci", "calisiyor"],
      ["Testçi", "sirada"],
      ["Kaşif", "bosta"],
    ],
  ],
  [
    "Phoenix",
    [
      ["Planlayıcı", "calisiyor"],
      ["Uygulayıcı", "sirada"],
      ["Testçi", "sessiz"],
      ["İnceleyici", "bosta"],
      ["Belgeci", "bosta"],
    ],
  ],
  [
    "portfolyo",
    [
      ["Tasarımcı", "bosta"],
      ["Uygulayıcı", "calisiyor"],
      ["Yazar", "sirada"],
      ["İnceleyici", "bosta"],
    ],
  ],
  [
    "tez",
    [
      ["Yazar", "izin"],
      ["Kaynakçı", "bosta"],
      ["Denetçi", "sirada"],
      ["Çevirmen", "bosta"],
    ],
  ],
  [
    "veri-temizleme",
    [
      ["Kaşif", "calisiyor"],
      ["Uygulayıcı", "sirada"],
      ["Testçi", "bosta"],
    ],
  ],
  [
    "ders-notlari",
    [
      ["Yazar", "sirada"],
      ["Denetçi", "bosta"],
    ],
  ],
];

const ONAY_KOMUTU = "pytest tests/test_geri_tusu.py -q";

function uye(proje: string, [rol, durum]: Uye, sira: number): OdaAjani {
  const { ajan, model, arac, simdi, dosyalar } = ROLLER[rol];
  const suren = durum === "calisiyor" || durum === "izin" || durum === "sessiz";
  const YAPILAN: Partial<Record<OdaAjani["durum"], string>> = {
    izin: ONAY_KOMUTU,
    sirada: "boş yer bekliyor",
    bosta: "son tur bitti",
  };
  const eylemler: Eylem[] = ["duzenledi", "okudu"];
  return {
    kimlik: `${proje}/${rol}`,
    klasor: `C:/kod/${proje}`,
    ajan,
    ad: rol,
    alt: "",
    model,
    durum,
    simdi: YAPILAN[durum] ?? simdi,
    arac: durum === "izin" ? "shield" : arac,
    dosyalar: dosyalar.map((yol, i) => ({
      yol,
      eylem: eylemler[i % 2] ?? "okudu",
      anMs: SIMDI_MS - i * 2 * DAKIKA_MS,
    })),
    sessizDakika: durum === "sessiz" ? 6 : null,
    baglam: {
      yuzde: 6 + ((sira * 17) % 58),
      kullanilan: (12 + ((sira * 29) % 140)) * 1_000,
      pencere: 200_000,
    },
    oran: suren ? { biten: 1 + (sira % 6), toplam: 8 } : null,
    turBasladiMs: suren ? SIMDI_MS - 134_000 : null,
  };
}

export const HARITA_AJANLARI: OdaAjani[] = TAKIMLAR.flatMap(([proje, uyeler], p) =>
  uyeler.map((bilgi, i) => uye(proje, bilgi, p * 6 + i)),
);

/** The agent whose details the sample screen with a panel opens with. */
export const HARITA_SECIMI = "Odyssey/Uygulayıcı";

const devir = (kimden: string, kime: string, hal: "yolda" | "teslim"): Kenar => ({
  kimden: `Odyssey/${kimden}`,
  kime: `Odyssey/${kime}`,
  tur: "devir",
  sayi: 1,
  hal,
});

/** A busy hour, the same on every start. */
function ornekAnlar(kimlik: string): number[] {
  const ajan = HARITA_AJANLARI.find((aday) => aday.kimlik === kimlik);
  const adet = ajan?.turBasladiMs === null ? 6 : 40;
  return Array.from({ length: adet }, (_, i) => {
    const pay = Math.abs(Math.sin((i + kimlik.length) * 12.9898) * 43.7585) % 1;
    return SIMDI_MS - pay ** 1.6 * 59 * DAKIKA_MS;
  });
}

export const HARITA_EKIBI: EkipVerisi = {
  simdi: () => new Date(SIMDI_MS),
  kenarlar: [devir("Planlayıcı", "Uygulayıcı", "teslim"), devir("İnceleyici", "Belgeci", "yolda")],
  olayAnlari: ornekAnlar,
  ayrinti: (kimlik) => ({
    mesajlar: [
      {
        kimlik: 1,
        kimden: "Planlayıcı",
        kime: "Uygulayıcı",
        metin: "Konumu (adım, satır, kaydırma) birlikte sakla; test ekle.",
      },
    ],
    kartlar: HARITA_AJANLARI.some((ajan) => ajan.kimlik === kimlik && ajan.durum === "izin")
      ? [
          {
            tur: "izin",
            istekKimligi: `p-${kimlik}`,
            parmakIzi: "ornek",
            arac: "commandExecution",
            girdi: { command: ONAY_KOMUTU },
            risk: "normal",
            oturumKapsami: null,
            karar: null,
            kaynak: null,
            telefonaGitti: false,
          },
        ]
      : [],
  }),
  izinYanitla: async () => {},
  onYeniOturum: () => {},
};
