import { describe, expect, it } from "vitest";
import type { TurnSpend } from "../../protokol/uretilen/TurnSpend";
import { hizOzeti } from "./hiz";

const SIMDI = new Date(2026, 11, 22, 10, 0);
const DAKIKA = 60_000;

interface Ornek {
  once?: number;
  oturum?: string;
  model?: string;
  yazilan?: number;
  yeni?: number;
  onbellekten?: number;
  ilk?: number | null;
  sure?: number | null;
}

const tur = ({
  once = 1,
  oturum = "claude",
  model = "opus",
  yazilan = 100,
  yeni = 100,
  onbellekten = 300,
  ilk = 1_000,
  sure = 2_000,
}: Ornek = {}): TurnSpend => ({
  session_id: oturum,
  at_ms: SIMDI.getTime() - once * DAKIKA,
  models: [
    {
      model,
      input_tokens: yeni,
      cache_read_tokens: onbellekten,
      cache_write_tokens: 0,
      output_tokens: yazilan,
      cost_micro_usd: null,
    },
  ],
  timing: { first_token_ms: ilk, model_ms: sure },
});
const ajan = (oturum: string) => (oturum === "local" ? "local" : "claude");
const ozet = (turlar: TurnSpend[], donem: "sonSaat" | "bugun" = "sonSaat") =>
  hizOzeti(turlar, donem, SIMDI, ajan);

describe("hizOzeti", () => {
  it("works out the figures of a turn from what the agent told", () => {
    expect(ozet([tur()]).turlar).toEqual([
      {
        oturum: "claude",
        anMs: SIMDI.getTime() - DAKIKA,
        ajan: "claude",
        model: "opus",
        ilkToken: 1_000,
        tokenSn: 50,
        onbellek: 75,
        token: 200,
      },
    ]);
  });

  it("leaves out what was not told instead of guessing it", () => {
    const { medyan, eksik, turlar } = ozet([
      tur({ ilk: null, sure: null, yeni: 0, onbellekten: 0 }),
      tur({ ilk: 400, sure: 0 }),
    ]);
    expect(turlar.map(({ ilkToken, tokenSn, onbellek }) => [ilkToken, tokenSn, onbellek])).toEqual([
      [null, null, null],
      [400, null, 75],
    ]);
    expect(medyan).toEqual({ ilkToken: 400, tokenSn: null, onbellek: 75 });
    expect(eksik).toEqual({ ilkToken: 1, tokenSn: 2, onbellek: 1 });
  });

  it("does not call the silence of a local server a cache of nothing", () => {
    expect(ozet([tur({ oturum: "local", onbellekten: 0 })]).turlar[0]?.onbellek).toBeNull();
    expect(ozet([tur({ oturum: "local" })]).turlar[0]?.onbellek).toBe(75);
    expect(ozet([tur({ onbellekten: 0 })]).turlar[0]?.onbellek).toBe(0);
  });

  it("takes the middle one, or the mean of the two in the middle", () => {
    const ilkler = (...degerler: number[]) =>
      ozet(degerler.map((ilk) => tur({ ilk }))).medyan.ilkToken;
    expect(ilkler(9_000, 100, 200)).toBe(200);
    expect(ilkler(9_000, 100, 200, 300)).toBe(250);
    expect(ilkler()).toBeNull();
  });

  it("keeps to the last hour or to today", () => {
    const turlar = [tur({ once: 59 }), tur({ once: 61 }), tur({ once: 10 * 60 + 1 })];
    expect(ozet(turlar).turlar).toHaveLength(1);
    expect(ozet(turlar, "bugun").turlar).toHaveLength(2);
  });

  it("lists the newest turn first and the models by how often they ran", () => {
    const { turlar, modeller } = ozet([
      tur({ once: 30, model: "haiku", ilk: 100 }),
      tur({ once: 20, model: "haiku", ilk: 300 }),
      tur({ once: 5 }),
    ]);
    expect(turlar.map(({ model }) => model)).toEqual(["opus", "haiku", "haiku"]);
    expect(modeller.map(({ model, tur: sayi, ilkToken }) => [model, sayi, ilkToken])).toEqual([
      ["haiku", 2, 200],
      ["opus", 1, 1_000],
    ]);
  });

  it("names a turn after the model that wrote the most, and counts them all", () => {
    const iki = tur({ yazilan: 10 });
    iki.models.push({ ...tur({ model: "sonnet", yazilan: 190 }).models[0] } as never);
    expect(ozet([iki]).turlar[0]).toMatchObject({ model: "sonnet", tokenSn: 100, token: 400 });
    expect(ozet([{ ...iki, models: [] }]).turlar).toEqual([]);
  });
});
