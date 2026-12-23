import { describe, expect, it } from "vitest";
import type { LocalModel } from "../protokol/uretilen/LocalModel";
import { acikModeller, boyutMetni, sunucuAdlari, sunucuyaGore } from "./modeller";

function model(ek: Partial<LocalModel>): LocalModel {
  return {
    id: "ollama/a",
    server: "ollama",
    address: "127.0.0.1:11434",
    name: "a",
    size_bytes: null,
    parameters: null,
    quantization: null,
    enabled: false,
    ...ek,
  };
}

describe("the local models", () => {
  it("are usable only once they are switched on", () => {
    const acik = model({ id: "ollama/b", enabled: true });
    const bulunan = { find: true, models: [model({}), acik], locked_by_policy: false };
    expect(acikModeller(bulunan)).toEqual([acik]);
    expect(acikModeller(null)).toEqual([]);
  });

  it("stand under the server that offers them", () => {
    const modeller = [
      model({ name: "a" }),
      model({ name: "c", server: "lm_studio", address: "127.0.0.1:1234" }),
      model({ name: "b" }),
    ];
    const gruplar = sunucuyaGore(modeller).map((grup) => [
      grup.adres,
      grup.modeller.map((aday) => aday.name),
    ]);
    expect(gruplar).toEqual([
      ["127.0.0.1:11434", ["a", "b"]],
      ["127.0.0.1:1234", ["c"]],
    ]);
    expect(sunucuAdlari(modeller)).toBe("Ollama, LM Studio");
  });

  it("say their size with a decimal only while it is small", () => {
    expect(boyutMetni(18e9, "tr")).toBe("18 GB");
    expect(boyutMetni(9e9, "tr")).toBe("9,0 GB");
    expect(boyutMetni(4_700_000_000, "en")).toBe("4.7 GB");
    expect(boyutMetni(275_000_000, "tr")).toBe("275 MB");
  });
});
