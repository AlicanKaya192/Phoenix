import { describe, expect, it } from "vitest";

const stiller = import.meta.glob<string>("../**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("scrollbars", () => {
  it("are drawn nowhere, neither by Phoenix nor by the operating system", () => {
    expect(stiller["./temel.css"]).toMatch(/\* \{\s*scrollbar-width: none;/);
    expect(stiller["./temel.css"]).toMatch(/::-webkit-scrollbar \{\s*display: none;/);
    // Any of these would bring a bar back in one place.
    const geriGetiren = Object.entries(stiller)
      .filter(([yol]) => yol !== "./temel.css")
      .filter(([, metin]) => /scrollbar-(?:width|color|gutter)|::-webkit-scrollbar/.test(metin))
      .map(([yol]) => yol);

    expect(geriGetiren).toEqual([]);
  });
});
