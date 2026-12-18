import { describe, expect, it } from "vitest";

// Every stylesheet and component of the interface, as text.
const sources = import.meta.glob("../**/*.{css,ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

const TOKEN_FILE = "./tokens.css";
const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch)\(/;

describe("colours", () => {
  it("appear only in the token file", () => {
    const offenders = Object.entries(sources)
      .filter(
        ([path]) =>
          path !== TOKEN_FILE && !path.endsWith(".test.ts") && !path.includes("/uretilen/"),
      )
      .filter(([, text]) => COLOUR_LITERAL.test(String(text)))
      .map(([path]) => path);

    expect(offenders).toEqual([]);
  });

  it("the check itself sees the stylesheets", () => {
    expect(Object.keys(sources)).toContain(TOKEN_FILE);
    expect(Object.keys(sources).length).toBeGreaterThan(3);
  });
});
