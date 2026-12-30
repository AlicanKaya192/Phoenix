import { describe, expect, it } from "vitest";
import { adaylar, seslenis } from "./seslen";

describe("seslenis", () => {
  it.each([
    ["@codex şuna bak", { ajan: "codex", not: "şuna bak" }],
    ["  @Claude, bitti mi?", { ajan: "claude", not: "bitti mi?" }],
    ["@gemini:\nilk satır", { ajan: "gemini", not: "ilk satır" }],
    ["@codex", { ajan: "codex", not: "" }],
  ])("finds whom %j calls", (metin, beklenen) => {
    expect(seslenis(metin)).toEqual(beklenen);
  });

  it.each([
    "codex bak",
    "şu @codex",
    "@codexe sor",
    "@codex/readme.md",
    "@openai/codex",
    "@local x",
  ])("takes %j as it is", (metin) => {
    expect(seslenis(metin)).toBeNull();
  });
});

it("offers the agents whose name goes on from what is written", () => {
  const ajanlar = ["claude", "codex", "local"] as const;

  expect(adaylar("@", ajanlar)).toEqual(["claude", "codex"]);
  expect(adaylar("@CO", ajanlar)).toEqual(["codex"]);
  expect(adaylar("@g", ajanlar)).toEqual([]);
  expect(adaylar("@codex ", ajanlar)).toEqual([]);
  expect(adaylar("a@c", ajanlar)).toEqual([]);
});
