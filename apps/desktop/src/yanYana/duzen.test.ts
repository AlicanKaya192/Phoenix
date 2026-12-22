import { beforeEach, describe, expect, it } from "vitest";
import {
  bolmeKapat,
  bolmeyeOdaklan,
  bosalt,
  type Duzen,
  duzeniKaydet,
  duzenSec,
  geriYukle,
  ILK_DUZEN,
  kayitliDuzen,
  odaktaki,
  oturumAc,
  oturumuYerlestir,
  tekBasina,
  yanaAc,
  yeniOturumBolmesi,
} from "./duzen";
import { yerlesim } from "./yerlesim";

/** The sessions pane by pane, the focused one in brackets; an empty pane is "-". */
function ozet(duzen: Duzen): string {
  return duzen.bolmeler
    .map(({ kimlik, oturum }) => {
      const ad = oturum ?? "-";
      return kimlik === duzen.odak ? `[${ad}]` : ad;
    })
    .join(" ");
}

/** Panes with these sessions, the one at `odak` focused. */
function duzen(oturumlar: (string | null)[], odak = 0): Duzen {
  return geriYukle({ oturumlar, odak }, () => true);
}

const kimligi = (d: Duzen, sira: number) => d.bolmeler[sira]?.kimlik ?? -1;

describe("the panes", () => {
  it("start as one empty pane", () => {
    expect(ozet(ILK_DUZEN)).toBe("[-]");
  });

  it("keep the open session first and focus the new empty one", () => {
    expect(ozet(duzenSec(duzen(["a"]), 2))).toBe("a [-]");
    expect(ozet(duzenSec(duzen(["a", "b"], 1), 6))).toBe("a b [-] - - -");
  });

  it("give up the empty panes first when fewer are chosen", () => {
    expect(ozet(duzenSec(duzen(["a", null], 1), 1))).toBe("[a]");
    expect(ozet(duzenSec(duzen([null, "a", null, "b"], 3), 2))).toBe("a [b]");
  });

  it("then keep the focused pane and the first ones", () => {
    expect(ozet(duzenSec(duzen(["a", "b", "c", "d"], 3), 2))).toBe("a [d]");
    expect(ozet(duzenSec(duzen(["a", "b", "c", "d"], 2), 1))).toBe("[c]");
  });

  it("open a session in the focused pane", () => {
    expect(ozet(oturumAc(duzen(["a", "b"], 1), "c"))).toBe("a [c]");
  });

  it("never open a session twice; the focus goes to its pane", () => {
    expect(ozet(oturumAc(duzen(["a", "b", null], 2), "a"))).toBe("[a] b -");
    const d = duzen(["a", "b"], 0);
    expect(ozet(oturumAc(d, "b", kimligi(d, 0)))).toBe("a [b]");
  });

  it("open a dropped session in the pane it was dropped on", () => {
    const d = duzen(["a", "b", "c"], 0);
    expect(ozet(oturumAc(d, "x", kimligi(d, 2)))).toBe("a b [x]");
  });

  it("put a started session into its own pane without taking the focus", () => {
    const d = duzen([null, "b"], 1);
    expect(ozet(oturumuYerlestir(d, kimligi(d, 0), "yeni"))).toBe("yeni [b]");
  });

  it("leave a pane alone that was given another session or closed meanwhile", () => {
    const d = duzen(["a", "b"], 1);
    expect(oturumuYerlestir(d, kimligi(d, 0), "yeni")).toBe(d);
    expect(oturumuYerlestir(d, 99, "yeni")).toBe(d);
  });

  it("split one pane in two with the dropped session on the right", () => {
    expect(ozet(yanaAc(duzen(["a"]), "b"))).toBe("a [b]");
    expect(ozet(yanaAc(duzen(["a"]), "a"))).toBe("[a]");
  });

  it("close a pane and pass its focus to the next one", () => {
    const d = duzen(["a", "b", "c"], 1);
    expect(ozet(bolmeKapat(d, kimligi(d, 1)))).toBe("a [c]");
    const son = duzen(["a", "b", "c"], 2);
    expect(ozet(bolmeKapat(son, kimligi(son, 2)))).toBe("a [b]");
  });

  it("keep the focus where it is when another pane closes", () => {
    const d = duzen(["a", "b", "c"], 2);
    expect(ozet(bolmeKapat(d, kimligi(d, 0)))).toBe("b [c]");
  });

  it("do not close the only pane", () => {
    const d = duzen(["a"]);
    expect(bolmeKapat(d, kimligi(d, 0))).toBe(d);
  });

  it("leave one pane alone, or empty it for another session", () => {
    const d = duzen(["a", "b", "c"], 0);
    expect(ozet(tekBasina(d, kimligi(d, 1)))).toBe("[b]");
    expect(ozet(bosalt(d, kimligi(d, 1)))).toBe("a [-] c");
  });

  it("start a new session in an empty pane if there is one, else in the focused one", () => {
    expect(ozet(yeniOturumBolmesi(duzen(["a", null], 0)))).toBe("a [-]");
    expect(ozet(yeniOturumBolmesi(duzen(["a", "b"], 0)))).toBe("[-] b");
    expect(ozet(yeniOturumBolmesi(duzen([null, null], 1)))).toBe("- [-]");
  });

  it("ignore a focus request for a pane that is gone", () => {
    const d = duzen(["a", "b"], 0);
    expect(bolmeyeOdaklan(d, 99)).toBe(d);
    expect(odaktaki(bolmeyeOdaklan(d, kimligi(d, 1))).oturum).toBe("b");
  });

  it("never reuse a closed pane's identity", () => {
    const d = duzenSec(duzen(["a"]), 2);
    const kapanan = kimligi(d, 1);
    const yeni = duzenSec(bolmeKapat(d, kapanan), 2);
    expect(kimligi(yeni, 1)).not.toBe(kapanan);
  });
});

describe("the kept layout", () => {
  beforeEach(() => localStorage.clear());

  it("comes back with its sessions and focus", () => {
    duzeniKaydet(duzen(["a", null, "c"], 2));
    const kayit = kayitliDuzen();
    expect(kayit && ozet(geriYukle(kayit, () => true))).toBe("a - [c]");
  });

  it("has an empty pane for a session that is gone", () => {
    expect(ozet(geriYukle({ oturumlar: ["a", "b"], odak: 1 }, (o) => o === "a"))).toBe("a [-]");
  });

  it("opens a session that was written twice only once", () => {
    expect(ozet(geriYukle({ oturumlar: ["a", "a"], odak: 0 }, () => true))).toBe("[a] -");
  });

  it.each([
    "bozuk",
    "null",
    "[]",
    '{"oturumlar":[],"odak":0}',
    '{"oturumlar":["a","b"],"odak":2}',
    '{"oturumlar":["a",5],"odak":0}',
    '{"oturumlar":["1","2","3","4","5","6","7"],"odak":0}',
  ])("is ignored when it cannot be read: %s", (deger) => {
    localStorage.setItem("phoenix.bolmeler", deger);
    expect(kayitliDuzen()).toBeNull();
  });

  it("does without storage that is turned off", () => {
    const kapali = {
      getItem: () => {
        throw new Error("off");
      },
      setItem: () => {
        throw new Error("off");
      },
    } as unknown as Storage;
    expect(kayitliDuzen(kapali)).toBeNull();
    expect(() => duzeniKaydet(ILK_DUZEN, kapali)).not.toThrow();
  });
});

describe("where the panes go", () => {
  const gorunen = (sayi: number, odak: number, genislik: number) =>
    yerlesim(sayi, odak, genislik).gorunenler;

  it("shows all of them in a window of the design's size", () => {
    expect(gorunen(2, 0, 1440)).toEqual([0, 1]);
    expect(gorunen(4, 0, 1440)).toEqual([0, 1, 2, 3]);
    expect(gorunen(6, 0, 1440)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("puts what does not fit into tabs, never the focused one", () => {
    expect(gorunen(4, 1, 880)).toEqual([0, 1]);
    expect(gorunen(4, 1, 440)).toEqual([1]);
    expect(gorunen(4, 3, 880)).toEqual([0, 3]);
    expect(gorunen(6, 5, 1300)).toEqual([0, 1, 2, 5]);
  });

  it("hides the sidebar under 1100 pixels, and only beside more than one pane", () => {
    expect(yerlesim(2, 0, 1099).kenarGizli).toBe(true);
    expect(yerlesim(2, 0, 1100).kenarGizli).toBe(false);
    expect(yerlesim(1, 0, 960).kenarGizli).toBe(false);
  });

  it("never draws a pane narrower than 360 pixels", () => {
    for (const sayi of [2, 3, 4, 5, 6]) {
      for (let genislik = 400; genislik <= 2000; genislik += 1) {
        const yer = yerlesim(sayi, sayi - 1, genislik);
        const alan = genislik - (yer.kenarGizli ? 0 : 280) - 20;
        const enCokYanYana = Math.max(...yer.pay.map((pay) => (yer.sutunlar / pay) as number));
        const bolme = (alan - 10 * (enCokYanYana - 1)) / enCokYanYana;
        expect(bolme, `${sayi} panes at ${genislik}`).toBeGreaterThanOrEqual(360);
        expect(yer.gorunenler).toContain(sayi - 1);
        expect(yer.pay).toHaveLength(yer.gorunenler.length);
      }
    }
  });

  it("fills both rows when three or five panes are left", () => {
    expect(yerlesim(3, 0, 1440)).toMatchObject({ sutunlar: 2, pay: [1, 1, 2] });
    expect(yerlesim(5, 0, 1440)).toMatchObject({ sutunlar: 6, pay: [2, 2, 2, 3, 3] });
  });
});
