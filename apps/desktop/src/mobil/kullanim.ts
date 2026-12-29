import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { ModelSpend } from "../protokol/uretilen/ModelSpend";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { TurnSpend } from "../protokol/uretilen/TurnSpend";
import type { UserDecision } from "../protokol/uretilen/UserDecision";

const HAFTA_GUNU = 7;
const GUN_SAATI = 24;
/** The shades a day has besides the empty one. */
export const SEVIYE = 4;

export interface ModelPayi {
  model: string;
  ajan: AgentKind | null;
  token: number;
}

/** What was done in one day or in several. */
export interface Kullanim {
  token: number;
  tur: number;
  onay: number;
  ret: number;
  /** The tokens of each hour of the day. */
  saatler: number[];
  /** The busiest first. */
  modeller: ModelPayi[];
  /** The busiest first. */
  sohbetler: { kimlik: string; token: number }[];
}

export interface Kayitlar {
  turlar: readonly TurnSpend[];
  kararlar: readonly UserDecision[];
}

export type AjaniBul = (oturum: string, model: string) => AgentKind | null;

/** The day `fark` days after the one `an` is in, by the calendar: a day may have 23 hours. */
export function gunBasi(an: number, fark = 0): number {
  const gun = new Date(an);
  return new Date(gun.getFullYear(), gun.getMonth(), gun.getDate() + fark).getTime();
}

/** What was read again from the cache is not counted: it is the same text over and over. */
function tokeni({ input_tokens, cache_write_tokens, output_tokens }: ModelSpend): number {
  return input_tokens + cache_write_tokens + output_tokens;
}

const topla = (sayilar: readonly number[]): number => sayilar.reduce((bir, iki) => bir + iki, 0);
const turunTokeni = ({ models }: TurnSpend): number => topla(models.map(tokeni));

const MODELIN_AJANI = [
  [/^claude/i, "claude"],
  [/^gemini/i, "gemini"],
  [/^(gpt|codex|o\d)/i, "codex"],
] as const satisfies readonly (readonly [RegExp, AgentKind])[];

/** Whose a model is: by its name, or its chat's agent where the name does not tell. */
export function ajaniBulan(sohbetler: readonly SessionSummary[]): AjaniBul {
  const ajanlar = new Map(sohbetler.map(({ session_id, agent }) => [session_id, agent]));
  return (oturum, model) =>
    MODELIN_AJANI.find(([kalip]) => kalip.test(model))?.[1] ?? ajanlar.get(oturum) ?? null;
}

export function kullanimOzeti({ turlar, kararlar }: Kayitlar, ajaniBul: AjaniBul): Kullanim {
  const saatler = Array.from({ length: GUN_SAATI }, () => 0);
  const modeller = new Map<string, ModelPayi>();
  const sohbetler = new Map<string, number>();
  for (const tur of turlar) {
    const { session_id, at_ms, models } = tur;
    const harcanan = turunTokeni(tur);
    const saat = new Date(at_ms).getHours();
    saatler[saat] = (saatler[saat] ?? 0) + harcanan;
    sohbetler.set(session_id, (sohbetler.get(session_id) ?? 0) + harcanan);
    for (const giden of models) {
      const { model } = giden;
      const pay = modeller.get(model) ?? { model, ajan: ajaniBul(session_id, model), token: 0 };
      modeller.set(model, { ...pay, token: pay.token + tokeni(giden) });
    }
  }
  return {
    token: topla(saatler),
    tur: turlar.length,
    onay: kararlar.filter(({ allowed }) => allowed).length,
    ret: kararlar.filter(({ allowed }) => !allowed).length,
    saatler,
    modeller: [...modeller.values()].sort((bir, oteki) => oteki.token - bir.token),
    sohbetler: [...sohbetler]
      .map(([kimlik, token]) => ({ kimlik, token }))
      .sort((bir, oteki) => oteki.token - bir.token),
  };
}

/** The records from `bas` on, up to `son`. */
export function arasi({ turlar, kararlar }: Kayitlar, bas: number, son = Infinity): Kayitlar {
  const icinde = ({ at_ms }: { at_ms: number }) => at_ms >= bas && at_ms < son;
  return { turlar: turlar.filter(icinde), kararlar: kararlar.filter(icinde) };
}

/** The tokens of each day something was used in, by the day's beginning. */
export function gunlukToken(turlar: readonly TurnSpend[]): Map<number, number> {
  const gunler = new Map<number, number>();
  for (const tur of turlar) {
    const gun = gunBasi(tur.at_ms);
    gunler.set(gun, (gunler.get(gun) ?? 0) + turunTokeni(tur));
  }
  return gunler;
}

/** The days by their weeks, Monday first, up to the week of `bugun`; `null` is a day to come. */
export function takvimHaftalari(ilk: number, bugun: number, enAz: number): (number | null)[][] {
  const pazartesi = (an: number) =>
    gunBasi(an, -((new Date(an).getDay() + HAFTA_GUNU - 1) % HAFTA_GUNU));
  const son = pazartesi(bugun);
  const bas = Math.min(pazartesi(ilk), gunBasi(son, -(enAz - 1) * HAFTA_GUNU));
  const haftalar: (number | null)[][] = [];
  for (let hafta = bas; hafta <= son; hafta = gunBasi(hafta, HAFTA_GUNU)) {
    haftalar.push(
      Array.from({ length: HAFTA_GUNU }, (_, sira) => {
        const gun = gunBasi(hafta, sira);
        return gun <= bugun ? gun : null;
      }),
    );
  }
  return haftalar;
}

/**
 * How dark a day is drawn. The used days are parted into equally many, so that a single huge day
 * does not make all others look empty.
 */
export function seviyeleyici(gunler: ReadonlyMap<number, number>): (token: number) => number {
  const sirali = [...gunler.values()].filter((token) => token > 0).sort((bir, iki) => bir - iki);
  const sinirlar = Array.from(
    { length: SEVIYE - 1 },
    (_, sira) => sirali[Math.floor(((sira + 1) * sirali.length) / SEVIYE)] ?? Infinity,
  );
  return (token) => (token <= 0 ? 0 : 1 + sinirlar.filter((sinir) => token >= sinir).length);
}

/** The days in a row with something used: the longest such row, and the one that still goes on. */
export function seriler(
  gunler: ReadonlyMap<number, number>,
  bugun: number,
): { simdiki: number; enUzun: number } {
  let enUzun = 0;
  let sira = 0;
  let once: number | null = null;
  for (const gun of [...gunler.keys()].sort((bir, iki) => bir - iki)) {
    sira = once !== null && gunBasi(once, 1) === gun ? sira + 1 : 1;
    enUzun = Math.max(enUzun, sira);
    once = gun;
  }
  // Today may still be used.
  const suruyor = once !== null && once >= gunBasi(bugun, -1);
  return { simdiki: suruyor ? sira : 0, enUzun };
}
