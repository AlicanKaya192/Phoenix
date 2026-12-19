import { describe, expect, it } from "vitest";
import { DILLER, dilSec, KAYNAK_DIL } from "./dil";

// Every area keeps its texts in its own `metinler` folder; the index exports
// them for all languages as `ceviriler`.
const areas = import.meta.glob<Record<string, unknown>>("../**/metinler/index.ts", {
  import: "ceviriler",
  eager: true,
});

type Leaf = "string" | "function";

/** Every key path of a text tree, with the kind of value it holds. */
function leaves(tree: unknown, prefix = ""): Map<string, Leaf> {
  const found = new Map<string, Leaf>();
  for (const [key, value] of Object.entries(tree as Record<string, unknown>)) {
    const path = prefix === "" ? key : `${prefix}.${key}`;
    if (typeof value === "string") {
      found.set(path, "string");
    } else if (typeof value === "function") {
      found.set(path, "function");
    } else {
      for (const [inner, kind] of leaves(value, path)) {
        found.set(inner, kind);
      }
    }
  }
  return found;
}

describe("text areas", () => {
  it("are found", () => {
    expect(Object.keys(areas).length).toBeGreaterThanOrEqual(2);
  });

  for (const [area, translations] of Object.entries(areas)) {
    describe(area, () => {
      const source = leaves(translations[KAYNAK_DIL]);

      it("exist in every language", () => {
        expect(Object.keys(translations).sort()).toEqual([...DILLER].sort());
      });

      for (const language of DILLER) {
        it(`${language} carries exactly the Turkish keys`, () => {
          expect(leaves(translations[language])).toEqual(source);
        });
      }

      for (const language of DILLER.filter((other) => other !== KAYNAK_DIL)) {
        it(`${language} is translated rather than copied`, () => {
          const own = leaves(translations[language]);
          const copied = [...own.keys()].filter(
            (path) =>
              own.get(path) === "string" &&
              valueAt(translations[language], path) === valueAt(translations[KAYNAK_DIL], path),
          );
          const strings = [...own.values()].filter((kind) => kind === "string").length;
          expect(copied.length).toBeLessThan(strings / 3);
        });
      }
    });
  }
});

function valueAt(tree: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], tree);
}

describe("dilSec", () => {
  it("takes the first supported language the system prefers", () => {
    expect(dilSec(["xx", "de-AT", "fr"])).toBe("de");
  });

  it("maps Portuguese to Brazilian Portuguese and Chinese to the simplified script", () => {
    expect(dilSec(["pt-PT"])).toBe("pt-BR");
    expect(dilSec(["zh-CN"])).toBe("zh");
  });

  it("falls back to English when nothing matches", () => {
    expect(dilSec(["xx"])).toBe("en");
    expect(dilSec([])).toBe("en");
  });
});
