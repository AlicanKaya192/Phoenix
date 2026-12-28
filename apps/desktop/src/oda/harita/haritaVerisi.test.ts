import { describe, expect, it } from "vitest";
import type { OdaAjani } from "../odaDurumu";
import { projelereAyir, yogunluklar } from "./haritaVerisi";

function ajan(kimlik: string, klasor: string): OdaAjani {
  return {
    kimlik,
    klasor,
    ajan: "claude",
    ad: null,
    alt: "",
    model: null,
    durum: "bosta",
    simdi: "",
    arac: null,
    dosyalar: [],
    sessizDakika: null,
    baglam: null,
    turBasladiMs: null,
    oran: null,
  };
}

describe("the projects of the team map", () => {
  it("are the folders the sessions work in, each named after its last part", () => {
    const projeler = projelereAyir([
      ajan("a", "C:/kod/odyssey"),
      ajan("b", "C:/kod/tez"),
      ajan("c", "c:\\kod\\Odyssey\\"),
    ]);

    expect(projeler.map((proje) => [proje.ad, proje.ajanlar.map((aday) => aday.kimlik)])).toEqual([
      ["odyssey", ["a", "c"]],
      ["tez", ["b"]],
    ]);
  });

  it("stay apart when two folders share their last part", () => {
    const projeler = projelereAyir([ajan("a", "/is/web"), ajan("b", "/ev/web")]);

    expect(projeler.map((proje) => proje.ad)).toEqual(["web", "web"]);
    expect(new Set(projeler.map((proje) => proje.anahtar)).size).toBe(2);
  });

  it("tell folders apart by letter case where the system does", () => {
    expect(projelereAyir([ajan("a", "/is/Web"), ajan("b", "/is/web")])).toHaveLength(2);
  });

  it("hold the agents that work in the project's worktrees too", () => {
    const projeler = projelereAyir([
      ajan("a", "C:/kod/odyssey"),
      ajan("b", "C:\\kod\\odyssey\\.wt\\geri-tusu"),
      ajan("c", "C:\\kod\\tez\\.wt\\giris"),
    ]);

    expect(projeler.map((proje) => [proje.ad, proje.ajanlar.map((aday) => aday.kimlik)])).toEqual([
      ["odyssey", ["a", "b"]],
      ["tez", ["c"]],
    ]);
  });
});

describe("the activity ticks", () => {
  const SAAT_MS = 3_600_000;

  it("count the last hour's events, old to new, against the busiest slot of all", () => {
    const an = 10 * SAAT_MS;
    const [cok, az] = yogunluklar(
      [
        [an - 1, an - 2, an - 3, an - 4, an - SAAT_MS + 1],
        [an - 1, an - SAAT_MS / 2],
      ],
      an,
      4,
    );

    expect(cok).toEqual([0.25, 0, 0, 1]);
    expect(az).toEqual([0, 0, 0.25, 0.25]);
  });

  it("leave out older events and draw nothing for a quiet hour", () => {
    const an = 10 * SAAT_MS;

    expect(yogunluklar([[an - SAAT_MS - 1], []], an, 2)).toEqual([
      [0, 0],
      [0, 0],
    ]);
  });
});
