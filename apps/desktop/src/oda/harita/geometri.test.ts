import { describe, expect, it } from "vitest";
import type { AjanHali, OdaAjani } from "../odaDurumu";
import { devirYayi, EGILME, type Geometri, geometri, kamera } from "./geometri";
import { type HaritaProjesi, projelereAyir } from "./haritaVerisi";
import { type Kutu, kimlikler, type Yerlesim, yerlesim } from "./yerlesim";

const HALLER: AjanHali[] = ["calisiyor", "izin", "sirada", "sessiz", "askida", "bosta"];
const UZUN = "Ödeme akışını baştan sona denetleyen inceleyici ajan";

function ekip(projeBoylari: number[], ad = "Uygulayıcı", projeAdi = "proje"): OdaAjani[] {
  let sira = 0;
  return projeBoylari.flatMap((boy, p) =>
    Array.from({ length: boy }, () => {
      sira += 1;
      return {
        kimlik: `a${sira}`,
        klasor: `/kod/${projeAdi}-${p}`,
        ajan: "claude",
        ad,
        alt: "",
        model: "claude-opus-5-5",
        durum: HALLER[sira % HALLER.length] ?? "bosta",
        simdi: "pytest tests/test_geri_tusu.py -q --maxfail=1",
        arac: "term",
        dosyalar: [],
        sessizDakika: null,
        baglam: null,
        turBasladiMs: null,
        oran: null,
      } satisfies OdaAjani;
    }),
  );
}

/** What the state adds to a name, in the language that needs the most room for it. */
const EK_ENI: Record<AjanHali, number> = {
  calisiyor: 20,
  izin: 185,
  sirada: 150,
  sessiz: 180,
  askida: 100,
  bosta: 100,
};

/** The sizes the stylesheet gives: wide letters, cut at each text's own limit. */
function boyutlar(ajanlar: OdaAjani[], projeler: HaritaProjesi[]) {
  return (id: string) => {
    const [tur, kimlik] = [id.slice(0, 2), id.slice(3)];
    const ajan = ajanlar.find((aday) => aday.kimlik === kimlik);
    const proje = projeler.find((aday) => aday.anahtar === kimlik);
    if (id === kimlikler.gobek) {
      return { w: 180, h: 16 };
    }
    if (tur === "dv") {
      return { w: 150, h: 22 };
    }
    if (proje) {
      return { w: Math.max(170, Math.min(200, proje.ad.length * 9)), h: 57 };
    }
    if (tur === "ik") {
      return { w: 26, h: 26 };
    }
    if (tur === "hp") {
      return {
        w: Math.min(130, (ajan?.ad?.length ?? 0) * 7) + EK_ENI[ajan?.durum ?? "izin"],
        h: 22,
      };
    }
    return { w: 204, h: 51 };
  };
}

// The two window sizes the design is held to, and the smaller one with the
// "everything is stopped" band over it.
const SAHNELER = {
  genis: { w: 1406, h: 736 },
  dar: { w: 926, h: 436 },
  bantli: { w: 926, h: 398 },
};
/** The scene's own buttons end here. */
const DUGMELERIN_ALTI = 40;
const PANEL = 364;
// Straight on, and the scene turned as far as the pointer can turn it.
const BAKISLAR = [
  [0, 0],
  [EGILME.dikey, EGILME.yatay],
  [EGILME.dikey, -EGILME.yatay],
  [-EGILME.dikey, EGILME.yatay],
  [-EGILME.dikey, -EGILME.yatay],
] as const;

interface Durum {
  ajanlar: OdaAjani[];
  alan: { w: number; h: number };
  tau?: number;
  sag?: number;
  odakSira?: number;
  devirler?: [string, string][];
}

function dene(durum: Durum): { g: Geometri; bakislar: Yerlesim[] } {
  const { ajanlar, alan, tau = 1, sag = 0, odakSira = 0, devirler = [] } = durum;
  const projeler = projelereAyir(ajanlar);
  const g = geometri(projeler, projeler[odakSira]?.anahtar ?? null, tau, { ...alan, sag });
  const bakislar = BAKISLAR.map(([egim, sapma]) =>
    yerlesim({
      ajanlar,
      devirler: devirler.map(([kimden, kime]) => ({
        kimden,
        kime,
        tur: "devir",
        sayi: 1,
        hal: "yolda",
      })),
      geometri: g,
      kamera: kamera(g.egim + egim, sapma, { x: g.genislik / 2, y: alan.h / 2 }),
      yukseklik: alan.h,
      boyut: boyutlar(ajanlar, projeler),
      isaretli: new Set(),
    }),
  );
  return { g, bakislar };
}

// Written apart from the code under test, which has its own idea of touching.
function ustUsteBinenler(kutular: Kutu[]): string[] {
  return kutular.flatMap((a, sira) =>
    kutular
      .slice(sira + 1)
      .filter((b) => {
        const en = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const boy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        return en > 0 && boy > 0;
      })
      .map((b) => `${a.id} × ${b.id}`),
  );
}

function disaTasanlar(kutular: Kutu[], w: number, h: number): string[] {
  return kutular
    .filter((k) => k.x < 0 || k.y < DUGMELERIN_ALTI || k.x + k.w > w || k.y + k.h > h)
    .map((k) => k.id);
}

describe.each(Object.entries(SAHNELER))("the texts of a %s scene", (_ad, alan) => {
  const ekipler: [string, OdaAjani[]][] = [
    ["24 agents in 6 projects", ekip([6, 5, 4, 4, 3, 2])],
    ["24 agents with long names", ekip([6, 5, 4, 4, 3, 2], UZUN, UZUN)],
    ["24 agents in one project", ekip([24])],
    ["8 projects with one agent each", ekip([1, 1, 1, 1, 1, 1, 1, 1])],
  ];

  it.each(ekipler)("never overlap or leave it: %s", (_etiket, ajanlar) => {
    const projeSayisi = projelereAyir(ajanlar).length;
    for (const sag of [0, PANEL]) {
      for (let odakSira = 0; odakSira < projeSayisi; odakSira += 1) {
        for (const tau of [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1]) {
          const { g, bakislar } = dene({ ajanlar, alan, tau, sag, odakSira });
          for (const { kutular } of bakislar) {
            const nerede = `tau ${tau}, project ${odakSira}, panel ${sag}`;
            expect(ustUsteBinenler(kutular), nerede).toEqual([]);
            expect(disaTasanlar(kutular, g.genislik, alan.h), nerede).toEqual([]);
          }
        }
      }
    }
  });

  // In the lowest scene a name may lie over a neighbour's dot rather than be left out.
  it.skipIf(alan === SAHNELER.bantli)("never cover an agent while there is room beside it", () => {
    const cark = ekip([6, 5, 4, 4, 3, 2]);
    for (const [sag, ekipler] of [
      [0, [ekip([6]), cark]],
      [PANEL, [ekip([4])]],
    ] as const) {
      for (const ajanlar of ekipler) {
        for (const tau of [0, 1]) {
          const { g, bakislar } = dene({ ajanlar, alan, tau, sag });
          bakislar.forEach(({ kutular }, i) => {
            const [egim, sapma] = BAKISLAR[i] ?? [0, 0];
            const k = kamera(g.egim + egim, sapma, { x: g.genislik / 2, y: alan.h / 2 });
            const dugumler = ajanlar
              .filter((ajan) => (g.ajanlar.get(ajan.kimlik)?.alfa ?? 0) > 0.5)
              .map((ajan) => {
                // One that waits for the user stands out of the fan.
                const z = ajan.durum === "izin" && g.e === 1 ? 120 : 64;
                const { x, y } = k(g.ajanlar.get(ajan.kimlik)?.dugum ?? { x: 0, y: 0 }, z);
                return { id: `dugum ${ajan.kimlik}`, x: x - 6, y: y - 6, w: 12, h: 12 };
              });
            const binen = dugumler.flatMap((dugum) => ustUsteBinenler([dugum, ...kutular]));
            expect(binen.filter((s) => s.includes("dugum"))).toEqual([]);
          });
        }
      }
    }
  });

  it("puts what an agent does nearer to it than to any other agent", () => {
    const ikinciBekliyor = ekip([4]).map((ajan, sira) => ({
      ...ajan,
      durum: HALLER[[2, 1, 3, 5][sira] ?? 0] ?? ajan.durum,
    }));
    for (const [ajanlar, sag] of [
      [ikinciBekliyor, 0],
      [ikinciBekliyor, PANEL],
      [ekip([4]), 0],
      [ekip([4]), PANEL],
      [ekip([8]), 0],
      [ekip([8]), PANEL],
    ] as const) {
      const { g, bakislar } = dene({ ajanlar, alan, sag });
      const k = kamera(g.egim, 0, { x: g.genislik / 2, y: alan.h / 2 });
      for (const kutu of bakislar[0]?.kutular.filter((aday) => aday.id.startsWith("uc:")) ?? []) {
        const uzakliklar = ajanlar.map((ajan) => {
          const z = ajan.durum === "izin" ? 120 : 64;
          const { x, y } = k(g.ajanlar.get(ajan.kimlik)?.dugum ?? { x: 0, y: 0 }, z);
          return [Math.hypot(kutu.x + kutu.w / 2 - x, kutu.y + kutu.h / 2 - y), ajan.kimlik];
        });
        const enYakin = uzakliklar.sort(([a], [b]) => Number(a) - Number(b))[0]?.[1];
        expect(`uc:${enYakin}`).toBe(kutu.id);
      }
    }
  });

  it("hop about less while the view tilts to and fro when they remember their places", () => {
    const ajanlar = ekip([6, 5, 4, 4, 3, 2]);
    const projeler = projelereAyir(ajanlar);
    const g = geometri(projeler, null, 0, { ...alan, sag: 0 });
    const bak = (sapma: number, onceki?: Yerlesim) =>
      yerlesim({
        ajanlar,
        devirler: [],
        geometri: g,
        kamera: kamera(g.egim, sapma, { x: g.genislik / 2, y: alan.h / 2 }),
        yukseklik: alan.h,
        boyut: boyutlar(ajanlar, projeler),
        isaretli: new Set(),
        onceki: onceki?.secilenler,
      });
    const atlama = (a: Yerlesim, b: Yerlesim) =>
      [...b.secilenler].filter(([id, sira]) => a.secilenler.get(id) !== sira).length;
    let [hatirlayan, unutkan] = [0, 0];
    for (let sapma = -EGILME.yatay; sapma < EGILME.yatay; sapma += 0.25) {
      let onceki = bak(sapma);
      for (const sonraki of [sapma + 0.25, sapma, sapma + 0.25, sapma]) {
        const simdi = bak(sonraki, onceki);
        expect(ustUsteBinenler(simdi.kutular)).toEqual([]);
        hatirlayan += atlama(onceki, simdi);
        unutkan += atlama(bak(sonraki - 0.25), bak(sonraki));
        onceki = simdi;
      }
    }
    expect(unutkan).toBeGreaterThan(0);
    expect(hatirlayan).toBeLessThan(unutkan / 2);
  });

  it("never cover the hub's name or another agent's tool", () => {
    const ajanlar = ekip([5]);
    const { g, bakislar } = dene({ ajanlar, alan });
    for (const { kutular, yerler } of bakislar) {
      for (const ajan of ajanlar) {
        const ikon = yerler.get(kimlikler.ikon(ajan.kimlik));
        expect(ikon).toBeDefined();
        const kutu = { id: "ikon", x: ikon?.x ?? 0, y: ikon?.y ?? 0, w: 26, h: 26 };
        const baskalari = kutular.filter((aday) => !aday.id.endsWith(`:${ajan.kimlik}`));
        expect(ustUsteBinenler([kutu, ...baskalari]).filter((s) => s.includes("ikon"))).toEqual([]);
      }
      const gobek = { id: "gobek", x: g.merkez.x - 40, y: g.merkez.y - 40, w: 80, h: 80 };
      expect(ustUsteBinenler([gobek, ...kutular]).filter((s) => s.includes("gobek"))).toEqual([]);
    }
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("name every one of %i agents in the fan", (sayi) => {
    for (const ad of ["Uygulayıcı", UZUN]) {
      for (const { gizliler } of dene({ ajanlar: ekip([sayi], ad), alan }).bakislar) {
        expect(gizliler.filter((id) => id.startsWith("hp:"))).toEqual([]);
      }
    }
  });

  it("never cover an agent that waits for the user, however crowded it gets", () => {
    const ajanlar = ekip([24]);
    const { g, bakislar } = dene({ ajanlar, alan });
    bakislar.forEach(({ kutular }, i) => {
      const [egim, sapma] = BAKISLAR[i] ?? [0, 0];
      const k = kamera(g.egim + egim, sapma, { x: g.genislik / 2, y: alan.h / 2 });
      const bekleyenler = ajanlar.filter((ajan) => ajan.durum === "izin");
      expect(bekleyenler.length).toBeGreaterThan(2);
      for (const ajan of bekleyenler) {
        const { x, y } = k(g.ajanlar.get(ajan.kimlik)?.dugum ?? { x: 0, y: 0 }, 120);
        const dugum = { id: "dugum", x: x - 12, y: y - 12, w: 24, h: 24 };
        expect(kutular.filter((kutu) => ustUsteBinenler([dugum, kutu]).length > 0)).toEqual([]);
      }
    });
  });

  it("name every project of the wheel and each agent that waits for an approval", () => {
    const ajanlar = ekip([6, 5, 4, 4, 3, 2]);
    const projeler = projelereAyir(ajanlar);
    const onayBekleyenler = ajanlar.filter((ajan) => ajan.durum === "izin");
    for (const { kutular } of dene({ ajanlar, alan, tau: 0 }).bakislar) {
      expect(kutular.map((kutu) => kutu.id).sort()).toEqual(
        [
          ...projeler.map((proje) => kimlikler.kunye(proje.anahtar)),
          ...onayBekleyenler.map((ajan) => kimlikler.hap(ajan.kimlik)),
        ].sort(),
      );
    }
  });

  it("keep every agent itself inside the scene", () => {
    for (const ajanlar of [ekip([1]), ekip([8]), ekip([24]), ekip([6, 5, 4, 4, 3, 2])]) {
      for (const tau of [0, 0.5, 1]) {
        const { g } = dene({ ajanlar, alan, tau });
        for (const [egim, sapma] of BAKISLAR) {
          const k = kamera(g.egim + egim, sapma, { x: g.genislik / 2, y: alan.h / 2 });
          for (const yer of g.ajanlar.values()) {
            const { x, y } = k(yer.dugum, 64);
            if (yer.alfa > 0.02) {
              expect(x).toBeGreaterThan(10);
              expect(x).toBeLessThan(g.genislik - 10);
              expect(y).toBeGreaterThan(10);
              expect(y).toBeLessThan(alan.h - 10);
            }
          }
        }
      }
    }
  });
});

describe("the way from the wheel to a project", () => {
  const ajanlar = ekip([4, 3, 2]);
  const projeler = projelereAyir(ajanlar);
  const yer = (tau: number, odak: string | null = projeler[1]?.anahtar ?? null) =>
    geometri(projeler, odak, tau, { w: 1406, h: 736, sag: 0 });

  it("starts from the same wheel whichever project opens", () => {
    const [bir, iki] = [yer(0, projeler[0]?.anahtar), yer(0, projeler[2]?.anahtar)];
    for (const [kimlik, a] of bir.ajanlar) {
      expect(iki.ajanlar.get(kimlik)?.dugum.x).toBeCloseTo(a.dugum.x, 6);
      expect(iki.ajanlar.get(kimlik)?.dugum.y).toBeCloseTo(a.dugum.y, 6);
    }
  });

  it("has no jump: a small step moves every agent only a little", () => {
    for (let tau = 0; tau < 1; tau += 0.01) {
      const [once, sonra] = [yer(tau), yer(tau + 0.01)];
      for (const [kimlik, a] of once.ajanlar) {
        const b = sonra.ajanlar.get(kimlik);
        const adim = Math.hypot((b?.dugum.x ?? 0) - a.dugum.x, (b?.dugum.y ?? 0) - a.dugum.y);
        expect(adim).toBeLessThan(50);
      }
    }
  });

  it("ends with the project's own agents only, spread over the hub from left to right", () => {
    const g = yer(1);
    const gorunen = ajanlar.filter((ajan) => (g.ajanlar.get(ajan.kimlik)?.alfa ?? 0) > 0);
    expect(gorunen).toEqual(projeler[1]?.ajanlar);
    const xler = gorunen.map((ajan) => g.ajanlar.get(ajan.kimlik)?.dugum.x ?? 0);
    expect([...xler].sort((a, b) => a - b)).toEqual(xler);
  });
});

describe("a handoff's arc", () => {
  const ajanlar = ekip([3, 2]);
  const projeler = projelereAyir(ajanlar);
  const g = (tau: number) =>
    geometri(projeler, projeler[0]?.anahtar ?? null, tau, { w: 1406, h: 736, sag: 0 });

  it("runs from the sender to the receiver, each way on its own path", () => {
    const [gidis, donus] = [devirYayi(g(1), "a1", "a2"), devirYayi(g(1), "a2", "a1")];
    const yakin = (kimlik: string, nokta: { x: number; y: number } | undefined) => {
      const dugum = g(1).ajanlar.get(kimlik)?.dugum;
      return Math.hypot((dugum?.x ?? 0) - (nokta?.x ?? 0), (dugum?.y ?? 0) - (nokta?.y ?? 0));
    };
    expect(yakin("a1", gidis?.noktalar[0])).toBeLessThan(yakin("a2", gidis?.noktalar[0]));
    expect(yakin("a2", gidis?.noktalar.at(-1))).toBeLessThan(yakin("a1", gidis?.noktalar.at(-1)));
    const [a, b] = [gidis?.noktalar[12], donus?.noktalar[12]];
    expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0))).toBeGreaterThan(20);
  });

  it("shows only in the open project", () => {
    expect(devirYayi(g(0), "a1", "a2")?.alfa).toBe(0);
    expect(devirYayi(g(1), "a1", "a2")?.alfa).toBe(1);
    expect(devirYayi(g(1), "a1", "a4")?.alfa).toBe(0);
    expect(devirYayi(g(1), "a1", "yok")).toBeNull();
  });

  it("carries a label for each direction without covering a name", () => {
    const { bakislar } = dene({
      ajanlar: ekip([4]),
      alan: SAHNELER.genis,
      devirler: [
        ["a1", "a2"],
        ["a2", "a1"],
      ],
    });
    for (const { kutular } of bakislar) {
      expect(kutular.filter((kutu) => kutu.id.startsWith("dv:"))).toHaveLength(2);
      expect(ustUsteBinenler(kutular)).toEqual([]);
    }
  });
});
