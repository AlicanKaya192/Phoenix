import { describe, expect, it } from "vitest";
import { dosyaGevsekMi, kabukGevsekMi } from "./gevsek";

describe("a loosened setting", () => {
  it("is a shell mode that asks less than the core's default", () => {
    expect(kabukGevsekMi("ask_always")).toBe(false);
    expect(kabukGevsekMi("skip_safe_list")).toBe(true);
    expect(kabukGevsekMi("never_ask")).toBe(true);
  });

  it("is never the file mode, whose default is already free inside the project", () => {
    expect(dosyaGevsekMi("free_in_project")).toBe(false);
    expect(dosyaGevsekMi("ask_always")).toBe(false);
  });
});
