import { describe, expect, it } from "vitest";
import { ayrilmaEki, belirtmeEki, bulunmaEki, ilgiEki, yonelmeEki } from "./turkce";

describe("Turkish suffixes", () => {
  it("follow how agent names are read, not how they are spelled", () => {
    expect(yonelmeEki("Claude")).toBe("'a");
    expect(yonelmeEki("Codex")).toBe("'e");
    expect(yonelmeEki("Claude Code")).toBe("'a");
    expect(ilgiEki("Claude Code")).toBe("'un");
    expect(ilgiEki("Codex")).toBe("'in");
    expect(ilgiEki("Codex CLI")).toBe("'ın");
  });

  it("fall back to the spelling for unknown names", () => {
    expect(yonelmeEki("Gemini")).toBe("'ye");
    expect(ilgiEki("Kimi")).toBe("'nin");
    expect(yonelmeEki("Ollama")).toBe("'ya");
  });

  it("give numbers the possessive accusative ending as they are read", () => {
    const expected: Record<number, string> = {
      1: "'i",
      2: "'si",
      3: "'ü",
      4: "'ü",
      5: "'i",
      6: "'sı",
      7: "'si",
      8: "'i",
      9: "'u",
      10: "'u",
      20: "'si",
      30: "'u",
      40: "'ı",
      60: "'ı",
      100: "'ü",
      1000: "'i",
      12: "'si",
    };
    for (const [number, suffix] of Object.entries(expected)) {
      expect(belirtmeEki(Number(number))).toBe(suffix);
    }
  });

  it("give numbers the locative ending as they are read", () => {
    const beklenen: Record<number, string> = {
      0: "'da",
      3: "'te",
      5: "'te",
      6: "'da",
      9: "'da",
      10: "'da",
      20: "'de",
      30: "'da",
      40: "'ta",
      45: "'te",
      50: "'de",
    };
    for (const [sayi, ek] of Object.entries(beklenen)) {
      expect(bulunmaEki(Number(sayi)), sayi).toBe(ek);
    }
  });

  it("gives names the ablative ending, hard after a voiceless consonant", () => {
    expect(["Claude", "Codex", "Gemini"].map((ad) => ad + ayrilmaEki(ad))).toEqual([
      "Claude'dan",
      "Codex'ten",
      "Gemini'den",
    ]);
  });
});
