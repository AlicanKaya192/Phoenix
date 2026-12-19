import { describe, expect, it } from "vitest";
import { dosyaGevsekMi, kabukGevsekMi } from "./gevsek";

describe("a loosened setting", () => {
  it("is a shell mode that asks less than the core's default", () => {
    expect(kabukGevsekMi("ask_always")).toBe(false);
    expect(kabukGevsekMi("skip_safe_list")).toBe(true);
    expect(kabukGevsekMi("never_ask")).toBe(true);
  });

  it("is a file mode that writes without asking, as the design's security audit counts it", () => {
    expect(dosyaGevsekMi("free_in_project")).toBe(true);
    expect(dosyaGevsekMi("ask_always")).toBe(false);
  });
});
