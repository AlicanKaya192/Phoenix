import { expect, it } from "vitest";
import { modelAdi } from "./modelAdi";

it.each([
  ["claude-opus-5-6", "Opus 5.6"],
  ["claude-haiku-4-5-20251001", "Haiku 4.5"],
  ["claude-fable-6", "Fable 6"],
  ["gpt-6-luna", "gpt-6-luna"],
])("modelAdi writes %s as %s", (kimlik, ad) => {
  expect(modelAdi(kimlik)).toBe(ad);
});
