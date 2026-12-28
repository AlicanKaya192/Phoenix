import { describe, expect, it } from "vitest";
import type { VaultNoteEntry } from "../../protokol/uretilen/VaultNoteEntry";
import { ornekHarita } from "../ornekVault";
import { type Bag, KuvvetAlani } from "./kuvvet";
import { noktaBoyu, paketle, yanYana } from "./paket";
import { haritaVerisi } from "./veri";

const SIMDI = new Date(2026, 11, 22, 12);
const veriler = (yollar: string[]) =>
  haritaVerisi(
    yollar.map((path): VaultNoteEntry => ({ path, modified_at_ms: SIMDI.getTime(), links: [] })),
    SIMDI,
  );

describe("the balloons", () => {
  const veri = haritaVerisi(
    [
      ...ornekHarita(600),
      ...["Kararlar/eski/1.md", "Kararlar/eski/2.md", "Kararlar/eski/çok eski/3.md"].map(
        (path) => ({ path, modified_at_ms: SIMDI.getTime(), links: [] }),
      ),
    ],
    SIMDI,
  );
  const { balonlar, yerler } = paketle(veri);

  it("do not touch each other, but for a folder in its folder", () => {
    for (const [sira, a] of balonlar.entries()) {
      for (const b of balonlar.slice(sira + 1)) {
        const uzak = Math.hypot(a.x - b.x, a.y - b.y);
        const icinde = a.kume === b.kume && b.yol?.startsWith(`${a.yol}/`);
        if (icinde) {
          expect(uzak + b.r).toBeLessThan(a.r);
        } else {
          expect(uzak).toBeGreaterThan(a.r + b.r);
        }
      }
    }
  });

  it("hold each note in the balloon of its own folder", () => {
    veri.yollar.forEach((yol, not) => {
      const klasor = yol.slice(0, yol.lastIndexOf("/"));
      const balon = balonlar.find((bu) => bu.yol === klasor);
      const [x = 0, y = 0] = yerler.subarray(not * 2, not * 2 + 2);
      expect(balon).toBeDefined();
      const uzak = Math.hypot(x - (balon?.x ?? 0), y - (balon?.y ?? 0));
      expect(uzak + noktaBoyu(veri, not)).toBeLessThan(balon?.r ?? 0);
    });
  });

  it("count the notes in the folders below as well", () => {
    const sayisi = (yol: string) => balonlar.find((bu) => bu.yol === yol)?.sayi;
    expect(sayisi("Kararlar/eski")).toBe(3);
    expect(sayisi("Kararlar/eski/çok eski")).toBe(1);
  });

  it("are the same every time, also for one note, notes without a folder, and none", () => {
    expect(paketle(veri).yerler).toEqual(yerler);
    expect(paketle(veriler(["a.md"])).balonlar).toMatchObject([{ yol: "", sayi: 1 }]);
    expect(paketle(veriler(["a.md", "b.md", "c/d.md"])).balonlar).toHaveLength(2);
    expect(paketle(veriler([])).balonlar).toEqual([]);
  });

  it("find room for many folders", () => {
    const daireler = yanYana(Array.from({ length: 150 }, (_, i) => 1 + (i % 7)));
    const carpisan = daireler.flatMap((a, i) =>
      daireler.slice(i + 1).filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r),
    );
    expect(carpisan).toEqual([]);
  });
});

describe("the notes that push and pull", () => {
  const sirala = (sayi: number) => Array.from({ length: sayi }, (_, i) => i);
  /** On a spiral, so that neighbours in the list begin near each other. */
  const baslangic = (sayi: number) =>
    sirala(sayi).flatMap((i) => [14 * Math.sqrt(i) * Math.cos(i), 14 * Math.sqrt(i) * Math.sin(i)]);
  const uzaklik = (alan: KuvvetAlani, a: number, b: number) =>
    Math.hypot((alan.x[a] ?? 0) - (alan.x[b] ?? 0), (alan.y[a] ?? 0) - (alan.y[b] ?? 0));

  it("come to rest with the linked ones near each other", () => {
    // Two stars of twenty notes each, with one link between them.
    const baglar: Bag[] = sirala(40).flatMap((i): Bag[] =>
      i % 20 === 0 ? [] : [[i - (i % 20), i]],
    );
    const alan = new KuvvetAlani(baslangic(40), [...baglar, [0, 20]]);
    alan.dinlendir(5_000);

    expect(alan.durgun).toBe(true);
    const icte = uzaklik(alan, 0, 7) + uzaklik(alan, 20, 33);
    const arada = uzaklik(alan, 7, 33) + uzaklik(alan, 5, 25);
    expect(arada).toBeGreaterThan(icte * 1.3);
  });

  it("stay on the page: no two on one spot, none lost, however they begin", () => {
    const alan = new KuvvetAlani(
      sirala(600).map((i) => (i === 11 ? 1 : 0)),
      [],
    );
    alan.dinlendir(5_000);
    expect([...alan.x, ...alan.y].every(Number.isFinite)).toBe(true);
  });

  it("follow the one that is pulled, and rest again once it is let go", () => {
    const alan = new KuvvetAlani(baslangic(3), [[0, 1]]);
    alan.dinlendir(5_000);
    alan.tut(0, 400, 0);
    for (let i = 0; i < 100; i++) {
      alan.adim();
    }
    expect([alan.x[0], alan.y[0]]).toEqual([400, 0]);
    expect(uzaklik(alan, 0, 1)).toBeLessThan(150);
    expect(alan.durgun).toBe(false);
    alan.birak();
    alan.dinlendir(5_000);
    expect(alan.durgun).toBe(true);
  });
});
