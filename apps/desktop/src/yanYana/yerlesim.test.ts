import { describe, expect, it } from "vitest";
import { yerlesim } from "./yerlesim";

const gizli = (bolme: number, genislik: number) => yerlesim(bolme, 0, genislik).kenarGizli;

describe("the sidebar", () => {
  it("stays beside one chat in the smallest window", () => {
    expect(gizli(1, 960)).toBe(false);
  });

  it("leaves its place to the chat when large text makes that window narrower still", () => {
    // 960 pixels at 130 percent.
    expect(gizli(1, 738)).toBe(true);
  });

  it("leaves it sooner to panes side by side", () => {
    expect([gizli(2, 1099), gizli(2, 1100)]).toEqual([true, false]);
  });
});
