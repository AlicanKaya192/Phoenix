import { expect, it } from "vitest";
import { cabaAnahtari, kayitliSecim, secimiKaydet } from "./sonSecim";

const OPUS = { id: "opus", name: "Opus", description: "", is_default: false, efforts: ["high"] };

function depo(kayit: string | null = null) {
  let deger = kayit;
  return {
    getItem: () => deger,
    setItem: (_: string, yeni: string) => {
      deger = yeni;
    },
  };
}

it("gives back the agent, its model and the effort that were picked", () => {
  const yer = depo();
  const secim = {
    ajan: "claude" as const,
    modeller: new Map([["claude" as const, OPUS]]),
    cabalar: new Map([[cabaAnahtari("claude", OPUS), "high"]]),
  };

  secimiKaydet(secim, yer);

  expect(kayitliSecim(yer)).toEqual(secim);
});

it.each([
  ["nothing", null],
  ["no JSON", "{"],
  ["null", "null"],
  ["other shapes", '{"ajan":"toString","modeller":{"claude":{"id":1},"x":{}},"cabalar":{"a":2}}'],
])("starts without a choice from %s", (_, kayit) => {
  expect(kayitliSecim(depo(kayit))).toEqual({
    ajan: null,
    modeller: new Map(),
    cabalar: new Map(),
  });
});

it("stays silent where nothing can be kept", () => {
  const kapali = {
    getItem: () => {
      throw new Error("off");
    },
    setItem: () => {
      throw new Error("off");
    },
  };

  secimiKaydet({ ajan: "codex", modeller: new Map(), cabalar: new Map() }, kapali);

  expect(kayitliSecim(kapali).ajan).toBeNull();
});
