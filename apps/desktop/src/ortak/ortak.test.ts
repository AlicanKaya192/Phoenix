import { describe, expect, it } from "vitest";
import stil from "./ortak.css?raw";

describe("a button that cannot be pressed", () => {
  it("looks like one", () => {
    expect(stil).toMatch(/\.btn2:disabled \{[^}]*opacity:/);
  });
});
