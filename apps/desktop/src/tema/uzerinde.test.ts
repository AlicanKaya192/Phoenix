import { describe, expect, it } from "vitest";

const stiller = import.meta.glob<string>("../**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Every rule of a stylesheet that is not within another one: its selector and what it says. */
function kurallar(css: string): { secici: string; govde: string }[] {
  return [...css.replaceAll(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(
    ([, secici = "", govde = ""]) => ({ secici: secici.trim(), govde }),
  );
}

describe("what can be pressed, under the pointer", () => {
  it("gets a veil over its background: buttons, links and the labels of choices", () => {
    const uzerinde = kurallar(stiller["./temel.css"] ?? "").find(({ secici }) =>
      secici.endsWith(":hover"),
    );
    for (const oge of ["button:enabled", "a[href]", "summary", "label:has(> input:enabled)"]) {
      expect(uzerinde?.secici).toContain(oge);
    }
    expect(uzerinde?.govde).toContain("box-shadow: inset 0 0 0 100vmax var(--uzerinde)");
  });

  it("has a color for it in every theme", () => {
    const tema = stiller["./tokens.css"] ?? "";
    const zeminler = tema.match(/^ {2}--raised:/gm)?.length ?? 0;
    expect(zeminler).toBeGreaterThan(2);
    expect(tema.match(/^ {2}--uzerinde:/gm)).toHaveLength(zeminler);
    expect(tema.match(/^ {2}--basiliyken:/gm)).toHaveLength(zeminler);
  });

  it("keeps it wherever a rule takes the shadow of something under the pointer", () => {
    const eksik = Object.entries(stiller).flatMap(([yol, css]) =>
      kurallar(css)
        .filter(
          ({ secici, govde }) => secici.includes(":hover") && /box-shadow:\s*none/.test(govde),
        )
        .map(({ secici }) => `${yol}: ${secici}`),
    );
    expect(eksik).toEqual([]);
  });
});
