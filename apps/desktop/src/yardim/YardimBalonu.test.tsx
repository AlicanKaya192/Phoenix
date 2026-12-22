import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ceviriler as ayarlar } from "../ayarlar/metinler";
import { ceviriler as codex } from "../codexIzinleri/metinler";
import { DILLER } from "../dil/dil";
import { ceviriler } from "./metinler";
import { YardimBalonu } from "./YardimBalonu";
import { balonYeri } from "./yerlesim";

const dugme = () => screen.getByRole("button", { name: "Dosya yazma: bu ne demek" });
const acikMi = () => screen.queryByRole("tooltip") !== null;

function ac() {
  render(
    <>
      <YardimBalonu ad="Dosya yazma" ne="Ne olduğu." degisen="Şunu değiştirir." />
      <button type="button">sonraki</button>
    </>,
  );
}

describe("YardimBalonu", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const bekle = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("waits a moment under the pointer and stays while the pointer is on the balloon", () => {
    ac();

    fireEvent.pointerEnter(dugme());
    bekle(299);
    expect(acikMi()).toBe(false);
    bekle(1);
    expect(screen.getByRole("tooltip").textContent).toBe(
      "Dosya yazmaNe olduğu.Neyi değiştirir Şunu değiştirir.",
    );

    const kap = dugme().parentElement as Element;
    fireEvent.pointerLeave(kap);
    bekle(100);
    fireEvent.pointerEnter(screen.getByRole("tooltip"));
    bekle(1000);
    expect(acikMi()).toBe(true);
    fireEvent.pointerLeave(kap);
    bekle(150);
    expect(acikMi()).toBe(false);
  });

  it("does not open when the pointer only passes over", () => {
    ac();

    fireEvent.pointerEnter(dugme());
    bekle(200);
    fireEvent.pointerLeave(dugme().parentElement as Element);
    bekle(1000);

    expect(acikMi()).toBe(false);
  });

  it("opens at once with a touch and closes with a press outside", () => {
    ac();

    fireEvent.pointerEnter(dugme(), { pointerType: "touch" });
    bekle(1000);
    expect(acikMi()).toBe(false);
    fireEvent.click(dugme());
    expect(acikMi()).toBe(true);
    fireEvent.pointerDown(document.body);

    expect(acikMi()).toBe(false);
  });

  it("stays open when the window changes size", () => {
    ac();
    fireEvent.click(dugme());

    fireEvent(window, new Event("resize"));

    expect(acikMi()).toBe(true);
  });

  it("closes when the page under it scrolls", () => {
    ac();
    fireEvent.click(dugme());

    fireEvent.scroll(document.body);

    expect(acikMi()).toBe(false);
  });
});

describe("YardimBalonu with the keyboard", () => {
  it("opens at once on focus, describes its button and closes when the focus leaves", async () => {
    ac();

    await userEvent.tab();
    expect(document.activeElement).toBe(dugme());
    expect(acikMi()).toBe(true);
    expect(dugme().getAttribute("aria-describedby")).toBe(screen.getByRole("tooltip").id);
    await userEvent.tab();

    expect(document.activeElement?.textContent).toBe("sonraki");
    expect(acikMi()).toBe(false);
  });

  it("closes with Escape and keeps the focus", async () => {
    ac();
    await userEvent.tab();

    await userEvent.keyboard("{Escape}");

    expect(acikMi()).toBe(false);
    expect(document.activeElement).toBe(dugme());
  });
});

describe("balonYeri", () => {
  const PENCERE = { width: 960, height: 600 };
  const BALON = { width: 320, height: 150 };
  const kutu = (left: number, top: number) => ({ left, top, right: left + 24, bottom: top + 24 });

  it("stands below the button and starts just before it", () => {
    expect(balonYeri(kutu(300, 100), BALON, PENCERE, 36)).toEqual({
      left: 288,
      top: 133,
      yukari: false,
      sola: false,
    });
  });

  it("opens above where there is no room below", () => {
    expect(balonYeri(kutu(300, 500), BALON, PENCERE, 36)).toMatchObject({ top: 341, yukari: true });
  });

  it("stays below when there is no room above either", () => {
    expect(balonYeri(kutu(300, 100), { width: 320, height: 480 }, PENCERE, 36).yukari).toBe(false);
  });

  it("opens to the left at the window's right edge", () => {
    expect(balonYeri(kutu(900, 100), BALON, PENCERE, 36)).toMatchObject({ left: 616, sola: true });
  });
});

describe("the help texts", () => {
  it.each(DILLER)("call the choices what the settings call them in %s", (dil) => {
    const yardim = ceviriler[dil];
    const ayar = ayarlar[dil];
    const { yazma } = codex[dil];

    for (const ad of Object.values(ayar.kabukKipleri)) {
      expect(yardim.kabukKomutlari.degisen).toContain(ad);
    }
    for (const ad of Object.values(ayar.dosyaKipleri)) {
      expect(yardim.dosyaYazma.degisen).toContain(ad);
    }
    expect(yardim.codexYazma.degisen).toContain(yazma.read_only.ad);
    expect(yardim.codexYazma.degisen).toContain(yazma.everywhere.ad);
  });
});
