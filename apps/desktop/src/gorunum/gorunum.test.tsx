import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GorunumSayfasi } from "../ayarlar/GorunumSayfasi";
import { useAzHareket } from "../oda/harita/useAzHareket";
import { GorunumSaglayici } from "./GorunumSaglayici";
import { type GorunumAyari, VARSAYILAN_GORUNUM } from "./gorunumAyari";

const kok = document.documentElement;
const kaydet = vi.fn<(ayar: GorunumAyari) => void>();
const yakinlastir = vi.fn<(oran: number) => Promise<void>>();

/** The system's own wish for less motion, which can change while the window is open. */
let sistemAz: boolean;
let sistemDegisti: () => void;

beforeEach(() => {
  sistemAz = false;
  sistemDegisti = () => {};
  kaydet.mockReset();
  yakinlastir.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("matchMedia", (media: string) => ({
    media,
    get matches() {
      return media.includes("reduced-motion") && sistemAz;
    },
    addEventListener: (_tur: string, dinleyici: () => void) => {
      if (media.includes("reduced-motion")) {
        sistemDegisti = dinleyici;
      }
    },
    removeEventListener: () => {},
  }));
});

afterEach(() => vi.unstubAllGlobals());

function HaritaHareketi() {
  return <output>{useAzHareket() ? "az" : "tam"}</output>;
}

function ac(ayar: Partial<GorunumAyari> = {}) {
  return render(
    <GorunumSaglayici
      ilkAyar={{ ...VARSAYILAN_GORUNUM, ...ayar }}
      kaydet={kaydet}
      yakinlastir={yakinlastir}
    >
      <GorunumSayfasi secili="phoenix" />
      <HaritaHareketi />
    </GorunumSaglayici>,
  );
}

const anahtar = (ad: string) => screen.getByRole("switch", { name: ad });
const acikMi = (ad: string) => anahtar(ad).getAttribute("aria-checked") === "true";

describe("motion", () => {
  it("opens panels with a spring and lets the ember move, as the design is", () => {
    ac();

    expect(kok.dataset.gecis).toBe("akici");
    expect(kok.dataset.hareket).toBe("tam");
    expect(kok.dataset.kor).toBeUndefined();
    expect(acikMi("Hareketi azalt")).toBe(false);
  });

  it("stops the springs, the ember's movement and the map when motion is reduced", async () => {
    ac();

    await userEvent.click(anahtar("Hareketi azalt"));

    expect(kok.dataset.hareket).toBe("az");
    expect(kok.dataset.gecis).toBe("yok");
    expect(screen.getByRole("status").textContent).toBe("az");
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_GORUNUM, azHareket: true });
  });

  it("follows the system until the user decides", () => {
    sistemAz = true;
    ac();
    expect(acikMi("Hareketi azalt")).toBe(true);
    expect(kok.dataset.hareket).toBe("az");

    sistemAz = false;
    act(() => sistemDegisti());

    expect(acikMi("Hareketi azalt")).toBe(false);
    expect(kok.dataset.hareket).toBe("tam");
    expect(kaydet).not.toHaveBeenCalled();
  });

  it("keeps the user's own choice against the system, and follows again once they agree", async () => {
    sistemAz = true;
    ac();

    await userEvent.click(anahtar("Hareketi azalt"));
    expect(kok.dataset.hareket).toBe("tam");
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_GORUNUM, azHareket: false });

    await userEvent.click(anahtar("Hareketi azalt"));
    expect(kok.dataset.hareket).toBe("az");
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_GORUNUM, azHareket: null });
  });

  it("turns only the springs off when smooth transitions are off", async () => {
    ac();

    await userEvent.click(anahtar("Akıcı geçişler"));

    expect(kok.dataset.gecis).toBe("yok");
    expect(kok.dataset.hareket).toBe("tam");
  });

  it("puts the ember out", async () => {
    ac();

    await userEvent.click(anahtar("Kor efekti"));

    expect(kok.dataset.kor).toBe("yok");
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_GORUNUM, kor: false });
  });
});

describe("text and density", () => {
  it("asks the window for the saved text size as it opens", () => {
    ac({ yaziBoyutu: 115 });

    expect(yakinlastir.mock.calls).toEqual([[1.15]]);
  });

  it("changes the size only when the handle is let go, so the slider does not run away", () => {
    ac();
    yakinlastir.mockClear();
    const surgu = screen.getByRole("slider", { name: "Yazı boyutu" });

    fireEvent.change(surgu, { target: { value: "110" } });
    fireEvent.change(surgu, { target: { value: "120" } });
    expect(yakinlastir).not.toHaveBeenCalled();
    expect(surgu.getAttribute("aria-valuetext")).toBe("%120");

    fireEvent.pointerUp(surgu);
    expect(yakinlastir.mock.calls).toEqual([[1.2]]);
    expect(kaydet.mock.calls).toEqual([[{ ...VARSAYILAN_GORUNUM, yaziBoyutu: 120 }]]);
  });

  it("changes it from the keyboard too", () => {
    ac();
    yakinlastir.mockClear();
    const surgu = screen.getByRole("slider", { name: "Yazı boyutu" });

    fireEvent.change(surgu, { target: { value: "105" } });
    fireEvent.keyUp(surgu, { key: "ArrowRight" });

    expect(yakinlastir.mock.calls).toEqual([[1.05]]);
  });

  it("goes on when the window cannot change the size", async () => {
    yakinlastir.mockRejectedValue(new Error("no shell"));

    ac({ yaziBoyutu: 115 });

    expect(await screen.findByRole("slider", { name: "Yazı boyutu" })).toBeTruthy();
  });

  it("packs the rows tighter", async () => {
    ac();
    expect(kok.dataset.yogunluk).toBe("dengeli");

    await userEvent.click(screen.getByRole("button", { name: "Sıkı" }));

    expect(kok.dataset.yogunluk).toBe("siki");
    expect(kaydet).toHaveBeenLastCalledWith({ ...VARSAYILAN_GORUNUM, yogunluk: "siki" });
  });

  it("writes code in the computer's own font", async () => {
    ac();
    await userEvent.click(screen.getByRole("button", { name: "Kod yazı tipi: JetBrains Mono" }));

    await userEvent.click(
      within(screen.getByRole("listbox")).getByRole("option", { name: "Bilgisayarın yazı tipi" }),
    );

    expect(kok.dataset.kodyazi).toBe("sistem");
    expect(screen.getByRole("button", { name: "Kod yazı tipi: Bilgisayarın yazı tipi" })).toBe(
      document.activeElement,
    );
  });
});

describe("without anything that can apply it", () => {
  it("the page does not offer what it cannot do", () => {
    render(<GorunumSayfasi secili="phoenix" />);

    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
  });
});

// Every component and stylesheet, as text: what opens must be known to the spring.
const kaynaklar = import.meta.glob<string>("../**/*.{tsx,css}", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("the springs", () => {
  const acilanlar = Object.entries(kaynaklar)
    .filter(([yol]) => yol.endsWith(".tsx") && !yol.includes(".test."))
    .flatMap(([, metin]) => [
      ...metin.matchAll(/className="([^" ]+)[^"]*"\s+role="(?:dialog|menu|listbox)"/g),
    ])
    .map((eslesme) => eslesme[1])
    // The lists in the search window and the palette are part of them; they do not open on their own.
    .filter((sinif) => sinif !== "ara-liste" && sinif !== "pal-liste");

  it("reach every dialog and menu", () => {
    const yay = kaynaklar["./gorunum.css"] ?? "";

    expect(acilanlar.length).toBeGreaterThan(8);
    expect(acilanlar.filter((sinif) => !yay.includes(`.${sinif}`))).toEqual([]);
  });

  it("and every other movement obey the page's marks, not the system behind the user's back", () => {
    const sorgulu = Object.entries(kaynaklar)
      .filter(([yol, metin]) => yol.endsWith(".css") && metin.includes("prefers-reduced-motion"))
      .map(([yol]) => yol);

    expect(sorgulu).toEqual([]);
  });
});
