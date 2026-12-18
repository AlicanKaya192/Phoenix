import { describe, expect, it } from "vitest";

const sources = import.meta.glob("./**/*.{ts,tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
});

// Spelled in two parts so this file does not match itself.
const RAW_HTML_PROP = ["dangerously", "SetInnerHTML"].join("");

describe("raw HTML", () => {
  it("is never injected by any component", () => {
    const offenders = Object.entries(sources)
      .filter(([, text]) => String(text).includes(RAW_HTML_PROP))
      .map(([path]) => path);

    expect(offenders).toEqual([]);
  });

  it("the check itself sees the components", () => {
    expect(Object.keys(sources)).toContain("./sohbet/AjanMesaji.tsx");
  });
});
