import type { AjanTuru } from "../../ortak/ajanlar";
import type { ModelSpend } from "../../protokol/uretilen/ModelSpend";
import type { TurnSpend } from "../../protokol/uretilen/TurnSpend";

export type HizDonemi = "sonSaat" | "bugun";
export const HIZ_DONEMLERI: readonly HizDonemi[] = ["sonSaat", "bugun"];

const SAAT_MS = 60 * 60 * 1_000;
const SANIYE_MS = 1_000;
const YUZ = 100;

/** `null` wherever the agent did not tell what the figure needs. */
export interface Degerler {
  /** Milliseconds until the first token of the answer. */
  ilkToken: number | null;
  /** Tokens written in a second of the model's time. */
  tokenSn: number | null;
  /** How much of what was read came from the cache, in percent. */
  onbellek: number | null;
}
export const OLCULER = ["ilkToken", "tokenSn", "onbellek"] as const satisfies (keyof Degerler)[];
export type Olcu = (typeof OLCULER)[number];

export interface TurHizi extends Degerler {
  oturum: string;
  anMs: number;
  ajan: AjanTuru | null;
  model: string;
  token: number;
}

export interface ModelHizi extends Degerler {
  model: string;
  ajan: AjanTuru | null;
  tur: number;
}

export interface HizOzeti {
  /** The middle value of the turns that have one. */
  medyan: Degerler;
  /** How many turns have none. */
  eksik: Record<Olcu, number>;
  modeller: ModelHizi[];
  /** The newest first. */
  turlar: TurHizi[];
}

const topla = (modeller: readonly ModelSpend[], alan: (model: ModelSpend) => number): number =>
  modeller.reduce((toplam, model) => toplam + alan(model), 0);

function onbellekOrani(modeller: readonly ModelSpend[], ajan: AjanTuru | null): number | null {
  const yeniden = topla(modeller, (model) => model.cache_read_tokens);
  const okunan =
    yeniden + topla(modeller, (model) => model.input_tokens + model.cache_write_tokens);
  // A local server that does not speak of its cache is counted as zero by the core.
  if (okunan === 0 || (ajan === "local" && yeniden === 0)) {
    return null;
  }
  return (yeniden / okunan) * YUZ;
}

function turHizi(tur: TurnSpend, ajan: AjanTuru | null): TurHizi | null {
  // A turn may call a second model for small work; it goes by the one that wrote the most.
  const model = [...tur.models].sort((a, b) => b.output_tokens - a.output_tokens)[0]?.model;
  if (model === undefined) {
    return null;
  }
  const yazilan = topla(tur.models, (harcanan) => harcanan.output_tokens);
  const { first_token_ms, model_ms } = tur.timing;
  return {
    oturum: tur.session_id,
    anMs: tur.at_ms,
    ajan,
    model,
    ilkToken: first_token_ms,
    tokenSn: model_ms !== null && model_ms > 0 ? (yazilan * SANIYE_MS) / model_ms : null,
    onbellek: onbellekOrani(tur.models, ajan),
    token: topla(
      tur.models,
      (harcanan) => harcanan.input_tokens + harcanan.cache_write_tokens + harcanan.output_tokens,
    ),
  };
}

const bilinenler = (turlar: readonly TurHizi[], olcu: Olcu): number[] =>
  turlar.map((tur) => tur[olcu]).filter((deger) => deger !== null);

function medyan(sayilar: readonly number[]): number | null {
  const sirali = [...sayilar].sort((a, b) => a - b);
  const orta = Math.floor(sirali.length / 2);
  const ust = sirali[orta];
  if (ust === undefined) {
    return null;
  }
  return sirali.length % 2 === 1 ? ust : ((sirali[orta - 1] ?? ust) + ust) / 2;
}

const medyanlar = (turlar: readonly TurHizi[]): Degerler => ({
  ilkToken: medyan(bilinenler(turlar, "ilkToken")),
  tokenSn: medyan(bilinenler(turlar, "tokenSn")),
  onbellek: medyan(bilinenler(turlar, "onbellek")),
});

/** How quick the models were in the turns of the period. */
export function hizOzeti(
  harcananlar: readonly TurnSpend[],
  donem: HizDonemi,
  simdi: Date,
  oturumAjani: (oturum: string) => AjanTuru | null,
): HizOzeti {
  const bas =
    donem === "sonSaat"
      ? simdi.getTime() - SAAT_MS
      : new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()).getTime();
  const turlar = harcananlar
    .filter((tur) => tur.at_ms >= bas)
    .map((tur) => turHizi(tur, oturumAjani(tur.session_id)))
    .filter((tur) => tur !== null)
    .sort((a, b) => b.anMs - a.anMs);
  const eksik = (olcu: Olcu) => turlar.length - bilinenler(turlar, olcu).length;
  const adlar = [...new Set(turlar.map((tur) => tur.model))];
  return {
    medyan: medyanlar(turlar),
    eksik: {
      ilkToken: eksik("ilkToken"),
      tokenSn: eksik("tokenSn"),
      onbellek: eksik("onbellek"),
    },
    modeller: adlar
      .map((model) => {
        const onunkiler = turlar.filter((tur) => tur.model === model);
        return {
          ...medyanlar(onunkiler),
          model,
          ajan: onunkiler[0]?.ajan ?? null,
          tur: onunkiler.length,
        };
      })
      .sort((a, b) => b.tur - a.tur),
    turlar,
  };
}
