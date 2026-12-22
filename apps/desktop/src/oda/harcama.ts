import type { AjanTuru } from "../ortak/ajanlar";
import type { ModelSpend } from "../protokol/uretilen/ModelSpend";
import type { TurnSpend } from "../protokol/uretilen/TurnSpend";
import type { UserDecision } from "../protokol/uretilen/UserDecision";

export type Donem = "bugun" | "hafta" | "ay";
export const DONEMLER: readonly Donem[] = ["bugun", "hafta", "ay"];

const GUN_SAYISI: Record<Donem, number> = { bugun: 1, hafta: 7, ay: 30 };
/** Today alone would be one bar. */
const EN_AZ_CUBUK = 7;
const YUZ = 100;
const MIKRO = 1_000_000;

/** What the core knows of the turns and of the user's answers. */
export interface Harcama {
  turlar: readonly TurnSpend[];
  kararlar: readonly UserDecision[];
}

export interface ModelPayi {
  model: string;
  ajan: AjanTuru | null;
  token: number;
  yuzde: number;
}

export interface GunCubugu {
  gun: Date;
  token: number;
}

export interface KullanimOzeti {
  token: number;
  /** Against the period before, in percent; `null` when nothing was used then. */
  degisim: number | null;
  /** Dollars; `null` when no turn named a price. */
  tutar: number | null;
  /** Whether some of the turns named no price. */
  tutarEksik: boolean;
  oturum: number;
  onay: number;
  ret: number;
  modeller: ModelPayi[];
  gunler: GunCubugu[];
}

/** The start of the day `once` days before `an`, by the calendar. */
function gunBasi(an: Date, once: number): Date {
  return new Date(an.getFullYear(), an.getMonth(), an.getDate() - once);
}

/** The oldest moment any of the periods and the one before it reach back to. */
export function enEskiAn(simdi: Date): Date {
  return gunBasi(simdi, 2 * GUN_SAYISI.ay - 1);
}

/** What was read again from the cache is not counted: it is the same text over and over. */
function token(model: ModelSpend): number {
  return model.input_tokens + model.cache_write_tokens + model.output_tokens;
}

const topla = (sayilar: number[]): number => sayilar.reduce((toplam, sayi) => toplam + sayi, 0);
const turTokeni = (tur: TurnSpend): number => topla(tur.models.map(token));

export function kullanimOzeti(
  { turlar, kararlar }: Harcama,
  donem: Donem,
  simdi: Date,
  oturumAjani: (oturum: string) => AjanTuru | null,
): KullanimOzeti {
  const gunSayisi = GUN_SAYISI[donem];
  const bas = gunBasi(simdi, gunSayisi - 1).getTime();
  const oncekiBas = gunBasi(simdi, 2 * gunSayisi - 1).getTime();
  const icinde = turlar.filter((tur) => tur.at_ms >= bas);
  const once = topla(
    turlar.filter((tur) => tur.at_ms >= oncekiBas && tur.at_ms < bas).map(turTokeni),
  );
  const toplam = topla(icinde.map(turTokeni));

  const paylar = new Map<string, ModelPayi>();
  for (const tur of icinde) {
    for (const harcanan of tur.models) {
      const pay = paylar.get(harcanan.model) ?? {
        model: harcanan.model,
        ajan: oturumAjani(tur.session_id),
        token: 0,
        yuzde: 0,
      };
      pay.token += token(harcanan);
      paylar.set(harcanan.model, pay);
    }
  }
  const fiyatlar = icinde.flatMap((tur) => tur.models.map((model) => model.cost_micro_usd));
  const bilinen = fiyatlar.filter((fiyat) => fiyat !== null);
  const verilen = kararlar.filter((karar) => karar.at_ms >= bas);

  const cubukSayisi = Math.max(EN_AZ_CUBUK, gunSayisi);
  const gunler = Array.from({ length: cubukSayisi }, (_, sira) => {
    const gun = gunBasi(simdi, cubukSayisi - 1 - sira);
    const ertesi = gunBasi(simdi, cubukSayisi - 2 - sira).getTime();
    return {
      gun,
      token: topla(
        turlar.filter((tur) => tur.at_ms >= gun.getTime() && tur.at_ms < ertesi).map(turTokeni),
      ),
    };
  });

  return {
    token: toplam,
    degisim: once > 0 ? ((toplam - once) / once) * YUZ : null,
    tutar: bilinen.length > 0 ? topla(bilinen) / MIKRO : null,
    tutarEksik: bilinen.length < fiyatlar.length,
    oturum: new Set(icinde.map((tur) => tur.session_id)).size,
    onay: verilen.filter((karar) => karar.allowed).length,
    ret: verilen.filter((karar) => !karar.allowed).length,
    modeller: [...paylar.values()]
      .map((pay) => ({ ...pay, yuzde: toplam > 0 ? (pay.token / toplam) * YUZ : 0 }))
      .sort((a, b) => b.token - a.token),
    gunler,
  };
}

/** `claude-opus-5-6` as people write it; other ids stay as they are. */
export function modelAdi(kimlik: string): string {
  const parcalar = /^claude-([a-z]+)-(\d+(?:-\d{1,2})*)(?:-\d{8})?(?:\[.*\])?$/.exec(kimlik);
  const [, aile, surum] = parcalar ?? [];
  return aile && surum
    ? `${aile.charAt(0).toUpperCase()}${aile.slice(1)} ${surum.replaceAll("-", ".")}`
    : kimlik;
}
