import { describe, expect, it } from "vitest";
import { applyTheme, resolveTheme, THEMES } from "./tema";
import tokens from "./tokens.css?raw";

describe("resolveTheme", () => {
  it("returns a named theme unchanged, whatever the system prefers", () => {
    for (const theme of THEMES) {
      expect(resolveTheme(theme, true)).toBe(theme);
      expect(resolveTheme(theme, false)).toBe(theme);
    }
  });

  it("follows the system when asked to", () => {
    expect(resolveTheme("sistem", true)).toBe("koyu");
    expect(resolveTheme("sistem", false)).toBe("acik");
  });
});

describe("applyTheme", () => {
  it("marks the root element with the theme", () => {
    const root = document.createElement("div");
    applyTheme("acik", root);
    expect(root.dataset.tema).toBe("acik");
  });
});

describe("tokens", () => {
  function tokenNames(theme: string): string[] {
    const block = new RegExp(`\\[data-tema="${theme}"\\]\\s*\\{([^}]*)\\}`).exec(tokens)?.[1] ?? "";
    return [...block.matchAll(/(--[a-z-]+)\s*:/g)].map((match) => match[1] ?? "").sort();
  }

  it("defines the same tokens in every theme", () => {
    const reference = tokenNames("phoenix");
    expect(reference.length).toBeGreaterThan(15);
    for (const theme of THEMES) {
      expect(tokenNames(theme)).toEqual(reference);
    }
  });
});
