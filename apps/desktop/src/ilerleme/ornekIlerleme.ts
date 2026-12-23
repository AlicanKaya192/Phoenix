import type { Ilerleme, MiniUygulama, Oge } from "../durum/sohbet";
import type { AppPart } from "../protokol/uretilen/AppPart";

// v5d.py `progress_app`. The bar counts the steps that are done, which the
// design's own share does not.

const an = (dakika: number, saniye: number) => new Date(2026, 11, 18, 14, dakika, saniye).getTime();
const ALT = "gpt-5-codex · test çalıştırıyor";

const HAZIR = { metin: "Bağımlılıklar hazır", durum: "done" } as const;
const BIRIM = { metin: "Birim testleri", durum: "done", sayac: "12 / 12" } as const;

function ilerleme(adimlar: Ilerleme["adimlar"], guncellemeMs: number): Ilerleme {
  return {
    tur: "ilerleme",
    adimlar,
    biten: adimlar.filter((adim) => adim.durum === "done").length,
    toplam: adimlar.length,
    guncellemeMs,
    suruyor: true,
  };
}

type Satir = readonly [ad: string, yuzde: number, renk: string, sonuc: string];

const STIL = `.satir { display: grid; grid-template-columns: minmax(0, 1fr) 220px 132px; align-items: center; gap: 12px; height: 30px; font-size: 13px }
.ad, .sonuc { font-family: ui-monospace, Consolas, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.sonuc { text-align: right; color: var(--phoenix-muted) }
.cubuk { height: 6px; border-radius: 3px; background: var(--phoenix-raised); overflow: hidden }
.dolu { height: 6px; border-radius: 3px }
`;
const SATIR_BOYU = 30;
const KENAR = 12;

function oge(tag: string, attributes: Record<string, string>, icinde: AppPart[]): AppPart[] {
  return [{ kind: "open", tag, attributes }, ...icinde, { kind: "close", tag }];
}

function sonuclar(satirlar: readonly Satir[], degisen: Partial<MiniUygulama> = {}): MiniUygulama {
  const parts = satirlar.flatMap(([ad, yuzde, renk, sonuc]) =>
    oge("div", { class: "satir" }, [
      ...oge("span", { class: "ad" }, [{ kind: "text", text: ad }]),
      ...oge("div", { class: "cubuk" }, [
        ...oge(
          "div",
          { class: "dolu", style: `width: ${yuzde}%; background: var(--phoenix-${renk})` },
          [],
        ),
      ]),
      ...oge("span", { class: "sonuc" }, [{ kind: "text", text: sonuc }]),
    ]),
  );
  return {
    tur: "miniUygulama",
    baslik: "Test sonuçları",
    sayfa: { style: STIL, parts },
    yukseklik: satirlar.length * SATIR_BOYU + KENAR,
    baglantiCikarildi: false,
    anMs: an(55, 40),
    ...degisen,
  };
}

const GERI_TUSU: Satir = ["tests/test_geri_tusu.py", 100, "ok", "4 geçti"];
const KONUM: Satir = ["tests/test_konum.py", 100, "ok", "6 geçti"];

export const ORNEK_ILERLEME: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Testleri çalıştır, sonucu tablo olarak göster." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "codex",
    alt: ALT,
    parcalar: [
      ilerleme(
        [
          HAZIR,
          BIRIM,
          { metin: "Uçtan uca testler", durum: "running", sayac: "3 / 8" },
          { metin: "Farkı Claude'a gönder", durum: "pending" },
        ],
        an(55, 40),
      ),
      sonuclar([
        GERI_TUSU,
        KONUM,
        ["tests/test_durum.py", 100, "ok", "2 geçti"],
        ["e2e/oynatici.spec.ts", 38, "accent", "3 / 8"],
      ]),
    ],
  },
];

/** The page held an outside link, and a card waits under it. */
export const ORNEK_ENGEL: Oge[] = [
  {
    tur: "ajan",
    kimlik: 1,
    ajan: "codex",
    alt: ALT,
    parcalar: [
      ilerleme(
        [
          HAZIR,
          BIRIM,
          { metin: "Uçtan uca testler", durum: "done", sayac: "7 / 8" },
          { metin: "Başarısız testi yeniden dene", durum: "running", sayac: "1 / 1" },
        ],
        an(56, 20),
      ),
      sonuclar([GERI_TUSU, KONUM, ["e2e/oynatici.spec.ts", 88, "err", "7 / 8 · 1 hata"]], {
        baglantiCikarildi: true,
        anMs: an(56, 2),
      }),
      {
        tur: "izin",
        istekKimligi: "ornek",
        parmakIzi: "ornek",
        arac: "commandExecution",
        girdi: { command: "npm run e2e -- --retries=1" },
        risk: "normal",
        oturumKapsami: null,
        karar: null,
        kaynak: null,
        telefonaGitti: true,
      },
    ],
  },
];
