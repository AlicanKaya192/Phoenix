import { describe, expect, it } from "vitest";

const stiller = import.meta.glob<string>("../**/*.css", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("scrollbars", () => {
  it("are drawn by Phoenix everywhere, never by the operating system", () => {
    expect(stiller["./temel.css"]).toContain("::-webkit-scrollbar-thumb");
    // Either of these would hand the bar back to the system, arrows included.
    const sisteme = Object.entries(stiller)
      .filter(([, metin]) => /scrollbar-(?:width|color)/.test(metin))
      .map(([yol]) => yol);

    expect(sisteme).toEqual([]);
  });
});
