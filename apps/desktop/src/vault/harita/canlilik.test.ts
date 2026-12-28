import { describe, expect, it } from "vitest";
import { iletim, nabiz, salin } from "./canlilik";

const ANLAR = Array.from({ length: 400 }, (_, i) => i * 0.13);

describe("what moves by itself", () => {
  it("floats no farther than it may, and not all alike", () => {
    for (const an of ANLAR) {
      const { x, y } = salin(an, 5, 3);
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(3);
      expect(nabiz(an, 5)).toBeGreaterThanOrEqual(0);
      expect(nabiz(an, 5)).toBeLessThanOrEqual(1);
    }
    expect(salin(1, 5, 3)).not.toEqual(salin(1, 6, 3));
  });

  it("sends each current along a link there is, and lights its end only on arrival", () => {
    const gorulen = ANLAR.map((an) => iletim(an, 2, 7));
    for (const { bag, yol, cakma } of gorulen) {
      expect([0, 1, 2, 3, 4, 5, 6]).toContain(bag);
      expect(yol).toBeGreaterThanOrEqual(0);
      expect(yol < 1 ? cakma === 0 : cakma > 0 && cakma <= 1).toBe(true);
    }
    expect(new Set(gorulen.map(({ bag }) => bag)).size).toBeGreaterThan(3);
  });
});
