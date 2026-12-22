import { describe, expect, it } from "vitest";
import type { ModelSpend } from "../protokol/uretilen/ModelSpend";
import type { TurnSpend } from "../protokol/uretilen/TurnSpend";
import { enEskiAn, kullanimOzeti } from "./harcama";

const SIMDI = new Date(2026, 11, 22, 15, 0);
const an = (gun: number, saat = 12) => new Date(2026, 11, gun, saat).getTime();
const model = (degisen: Partial<ModelSpend> = {}): ModelSpend => ({
  model: "claude-opus-5-6",
  input_tokens: 100,
  cache_read_tokens: 9_000,
  cache_write_tokens: 200,
  output_tokens: 700,
  cost_micro_usd: 1_500_000,
  ...degisen,
});
const tur = (oturum: string, at_ms: number, ...models: ModelSpend[]): TurnSpend => ({
  session_id: oturum,
  at_ms,
  models,
  timing: { first_token_ms: null, model_ms: null },
});
const ajan = (oturum: string) => (oturum === "cx" ? "codex" : "claude");

describe("kullanimOzeti", () => {
  const harcama = {
    turlar: [
      tur("a", an(21, 23), model({ output_tokens: 1_700 })),
      tur("a", an(22, 0), model()),
      tur("a", an(22, 10), model({ model: "claude-haiku-5-5", output_tokens: 1_700 })),
      tur("cx", an(22, 11), model({ model: "gpt-6", cost_micro_usd: null, output_tokens: 0 })),
    ],
    kararlar: [
      { at_ms: an(21), allowed: false },
      { at_ms: an(22), allowed: true },
      { at_ms: an(22), allowed: true },
      { at_ms: an(22), allowed: false },
    ],
  };

  it("counts today from midnight, without what the cache gave again", () => {
    const bugun = kullanimOzeti(harcama, "bugun", SIMDI, ajan);

    expect(bugun).toMatchObject({ token: 3_300, oturum: 2, onay: 2, ret: 1 });
    // Yesterday was 2 000.
    expect(bugun.degisim).toBeCloseTo(65);
    expect(bugun.modeller.map(({ model: ad, ajan: tur, token }) => [ad, tur, token])).toEqual([
      ["claude-haiku-5-5", "claude", 2_000],
      ["claude-opus-5-6", "claude", 1_000],
      ["gpt-6", "codex", 300],
    ]);
  });

  it("adds up the prices that are known and says when one is not", () => {
    expect(kullanimOzeti(harcama, "bugun", SIMDI, ajan)).toMatchObject({
      tutar: 3,
      tutarEksik: true,
    });
    const codex = { turlar: harcama.turlar.slice(3), kararlar: [] };
    expect(kullanimOzeti(codex, "bugun", SIMDI, ajan).tutar).toBeNull();
  });

  it("counts a local model's tokens and never a price for them, known or missing", () => {
    const yerel = tur("yr", an(22, 12), model({ model: "ollama/qwen", cost_micro_usd: null }));
    const kimin = (oturum: string) => (oturum === "yr" ? "local" : ajan(oturum));
    const claude = tur("a", an(22, 10), model());

    expect(kullanimOzeti({ turlar: [yerel], kararlar: [] }, "bugun", SIMDI, kimin)).toMatchObject({
      token: 1_000,
      tutar: null,
      tutarEksik: false,
      yalnizYerel: true,
    });
    expect(
      kullanimOzeti({ turlar: [claude, yerel], kararlar: [] }, "bugun", SIMDI, kimin),
    ).toMatchObject({ token: 2_000, tutar: 1.5, tutarEksik: false, yalnizYerel: false });
  });

  it("draws a bar for each day of the period, at least a week of them", () => {
    const bugun = kullanimOzeti(harcama, "bugun", SIMDI, ajan).gunler;

    expect(bugun.map(({ gun }) => gun.getDate())).toEqual([16, 17, 18, 19, 20, 21, 22]);
    expect(bugun.slice(-2).map(({ token }) => token)).toEqual([2_000, 3_300]);
    expect(kullanimOzeti(harcama, "ay", SIMDI, ajan).gunler).toHaveLength(30);
  });

  it("compares with nothing when the period before was empty", () => {
    expect(kullanimOzeti(harcama, "hafta", SIMDI, ajan).degisim).toBeNull();
    expect(kullanimOzeti({ turlar: [], kararlar: [] }, "ay", SIMDI, ajan)).toMatchObject({
      token: 0,
      tutar: null,
      modeller: [],
    });
  });

  it("asks back far enough for two months", () => {
    expect(enEskiAn(SIMDI)).toEqual(new Date(2026, 9, 24));
  });
});
