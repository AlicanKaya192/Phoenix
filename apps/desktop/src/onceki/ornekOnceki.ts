import type { AjanBlogu, Oge } from "../durum/sohbet";

const AN = Date.UTC(2026, 11, 22, 15, 20);

const CEVAP: AjanBlogu["parcalar"][number] = {
  tur: "oncekiOturum",
  sorgu: "geri tuşu sürüm notu",
  parcalar: [
    {
      session_id: "gecmis-1",
      session_title: "2.1.0 sürüm notu ve etiket",
      agent: "codex",
      seq: 41,
      at_ms: AN,
      by_user: false,
      text: "2.1.0 sürümünde yalnızca adım numarası saklandı; satır ve kaydırma sonraki sürüme bırakıldı. CI'da ODYSSEY_E2E_TOKEN=•••••••• ile e2e testi koşuldu.",
      masked: 1,
    },
    {
      session_id: "gecmis-2",
      session_title: "Geri tuşu düzeltmesi",
      agent: "claude",
      seq: 12,
      at_ms: AN - 86_400_000,
      by_user: true,
      text: "Geri tuşu için sürüm notuna tek cümle yeter.",
      masked: 0,
    },
  ],
};

/** The design's frame (v5e.py `onceki_oturum`), up to the question that goes to the user. */
export const ORNEK_ONCEKI: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin: "2.1.0 sürüm notunda geri tuşu için ne yazmıştık? Önceki oturuma sor.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · Planlayıcı",
    parcalar: [
      CEVAP,
      {
        tur: "metin",
        seq: 3,
        metin: "Önceki oturumda kaydırma için karar verilmemiş; yalnızca adım numarası saklanmış.",
      },
    ],
  },
];

/** The whole frame: then the one who does the work is stuck, and its question reaches the user. */
export const ORNEK_TIRMANIS: Oge[] = [
  ...ORNEK_ONCEKI,
  {
    tur: "ajan",
    kimlik: 4,
    ajan: "codex",
    alt: "gpt-5-codex · Uygulayıcı · takıldı",
    parcalar: [
      {
        tur: "soru",
        istekKimligi: "tirmanis-1",
        parmakIzi: "f",
        sorular: [
          {
            question: "kaydirma None gelirse oynatıcı nereden başlasın?",
            header: "",
            options: [
              { label: "Son bilinen konumdan", description: "" },
              { label: "Dersin başından", description: "" },
            ],
            multi_select: false,
          },
        ],
        oncekiler: [
          {
            name: "Planlayıcı",
            agent: "claude",
            at_ms: new Date(2026, 11, 23, 14, 55).getTime(),
          },
        ],
        yanitlar: null,
        kaynak: null,
      },
    ],
  },
];
