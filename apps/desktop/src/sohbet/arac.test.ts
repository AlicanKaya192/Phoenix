import { describe, expect, it } from "vitest";
import { goreliYol } from "./arac";

describe("goreliYol", () => {
  it.each([
    ["C:\\Kod\\odyssey\\app\\ders.py", "C:\\kod\\odyssey", "app/ders.py"],
    ["C:/kod/odyssey/app/ders.py", "C:\\kod\\odyssey\\", "app/ders.py"],
    ["/ev/kod/odyssey/a.py", "/ev/kod/odyssey", "a.py"],
    // Beside the project, above it, or no path at all: as it is.
    ["C:/kod/odyssey-2/a.py", "C:/kod/odyssey", "C:/kod/odyssey-2/a.py"],
    ["C:/kod/odyssey", "C:/kod/odyssey", "C:/kod/odyssey"],
    ["cargo test", "C:/kod/odyssey", "cargo test"],
    ["C:/kod/a.py", null, "C:/kod/a.py"],
  ])("writes %s seen from %s as %s", (yol, klasor, beklenen) => {
    expect(goreliYol(yol, klasor)).toBe(beklenen);
  });
});
