import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import agacKaynagi from "../agac/OturumAgaci.tsx?raw";
import noktaKaynagi from "../noktalar/KontrolNoktalari.tsx?raw";
import onizlemeKaynagi from "../onizleme/Onizleme.tsx?raw";
import onizleme from "../onizleme/onizleme.css?raw";
import cerceve from "../uygulama/cerceve.css?raw";
import { usePanelGenisligi } from "./PanelKenari";
import { kayitliGenislik, type PanelAdi } from "./panelGenisligi";

function Panel({ ad }: { ad: PanelAdi }) {
  const { stil, kenar } = usePanelGenisligi(ad);
  return (
    <aside className="yan-panel" aria-label="Deneme" style={stil}>
      {kenar}
    </aside>
  );
}

const ciz = (ad: PanelAdi = "noktalar") =>
  render(
    <div className="cerceve">
      <div className="side" />
      <main className="main" />
      <Panel ad={ad} />
    </div>,
  );

const tutamac = () => screen.getByRole("separator", { name: "Panel genişliği" });
const deger = () => Number(tutamac().getAttribute("aria-valuenow"));
const genislik = () => screen.getByLabelText("Deneme").style.getPropertyValue("--panel");

beforeEach(() => {
  localStorage.clear();
  // The test page has no layout: a window of 1500 pixels with a sidebar of 280.
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1500);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(280);
  HTMLElement.prototype.setPointerCapture = () => {};
});
afterEach(() => vi.restoreAllMocks());

const surukle = (nereden: number, nereye: number) => {
  fireEvent.pointerDown(tutamac(), { clientX: nereden, button: 0, pointerId: 1 });
  fireEvent.pointerMove(tutamac(), { clientX: nereye, pointerId: 1 });
  fireEvent.pointerUp(tutamac(), { clientX: nereye, pointerId: 1 });
};

describe("the edge of a panel", () => {
  it("is drawn to the left to widen the panel and stops where the chat needs its room", () => {
    ciz();
    expect(deger()).toBe(340);

    surukle(1000, 900);
    expect(deger()).toBe(440);
    expect(genislik()).toBe("440px");

    surukle(900, 0);
    expect(deger()).toBe(740);
    expect(tutamac().getAttribute("aria-valuemax")).toBe("740");
    surukle(0, 2000);
    expect(deger()).toBe(300);
    expect(tutamac().getAttribute("aria-valuemin")).toBe("300");
  });

  it("does not move the panel under a pointer that only passes", () => {
    ciz();
    fireEvent.pointerMove(tutamac(), { clientX: 10, pointerId: 1 });
    expect(deger()).toBe(340);
  });

  it("keeps the width for that panel alone, and forgets it on a double click", async () => {
    const { unmount } = ciz("agac");
    surukle(1000, 940);
    unmount();

    const ikinci = ciz("agac");
    expect(deger()).toBe(400);
    ikinci.unmount();
    ciz("noktalar");
    expect(deger()).toBe(340);
    await userEvent.dblClick(tutamac());
    expect(kayitliGenislik("noktalar")).toBeNull();
    expect(kayitliGenislik("agac")).toBe(400);
  });

  it("goes back to the first width on a double click", async () => {
    ciz();
    surukle(1000, 900);
    await userEvent.dblClick(tutamac());
    expect(deger()).toBe(340);
  });

  it("follows the arrow keys, Home and End", async () => {
    ciz();
    await userEvent.tab();
    expect(document.activeElement).toBe(tutamac());

    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowRight}");
    expect(deger()).toBe(356);
    await userEvent.keyboard("{End}");
    expect(deger()).toBe(740);
    await userEvent.keyboard("{Home}");
    expect(deger()).toBe(300);
    expect(kayitliGenislik("noktalar")).toBe(300);
  });
});

// The test page draws nothing, so the rules are read.
it("a window made smaller takes the room from the panel and not from the chat", () => {
  const kural = /:where\(\.yan-panel\) \{[^}]*width: min\(\s*var\(--panel\),\s*max\(/;
  expect(cerceve).toMatch(kural);
  expect(cerceve).toContain("100% - var(--panel-kenar) - var(--panel-kalan)");
  expect(onizleme).not.toMatch(/\.yan-panel\.onz \{[^}]*width: min/);
});

it("every panel beside the chat has the edge", () => {
  for (const kaynak of [agacKaynagi, noktaKaynagi, onizlemeKaynagi]) {
    expect(kaynak).toMatch(/usePanelGenisligi\("(agac|noktalar|onizleme)"\)/);
    expect(kaynak).toContain("style={stil}");
    expect(kaynak).toContain("{kenar}");
  }
});
