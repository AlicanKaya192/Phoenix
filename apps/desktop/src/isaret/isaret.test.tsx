import { act, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { gorunumuKaydet, VARSAYILAN_GORUNUM } from "../gorunum/gorunumAyari";
import type { Event } from "../protokol/uretilen/Event";
import type { EkranIsareti } from "../uygulama/kabuk";
import { IsaretUygulama } from "./IsaretUygulama";
import { useIsaretler } from "./useIsaretler";
import { altindaMi, cerceve, yaziYeri } from "./yer";

const EKRAN = { width: 1000, height: 600 };
const YAZI = { width: 200, height: 40 };

describe("where a mark stands", () => {
  it("frames an area a little outside it", () => {
    expect(cerceve({ left: 100, top: 100, width: 80, height: 30 }, EKRAN)).toEqual({
      left: 90,
      top: 90,
      width: 100,
      height: 50,
    });
  });

  it("keeps the frame on the screen, though the area reaches over its edge", () => {
    expect(cerceve({ left: -50, top: 580, width: 2000, height: 300 }, EKRAN)).toEqual({
      left: 4,
      top: 570,
      width: 992,
      height: 26,
    });
  });

  it("puts the words above a point, and below it at the top of the screen", () => {
    const nokta = (top: number) => ({ left: 500, top, width: 0, height: 0 });
    expect(yaziYeri(nokta(300), YAZI, EKRAN)).toEqual({ left: 400, top: 222 });
    expect(altindaMi(nokta(300), YAZI, EKRAN)).toBe(false);
    expect(yaziYeri(nokta(20), YAZI, EKRAN)).toEqual({ left: 400, top: 58 });
    expect(altindaMi(nokta(20), YAZI, EKRAN)).toBe(true);
  });

  it("puts the words under a frame, and above it at the bottom of the screen", () => {
    const alan = (top: number) => ({ left: 450, top, width: 100, height: 20 });
    expect(yaziYeri(alan(100), YAZI, EKRAN)).toEqual({ left: 400, top: 142 });
    expect(yaziYeri(alan(560), YAZI, EKRAN)).toEqual({ left: 400, top: 498 });
  });

  it("never lets the words leave the screen", () => {
    for (const left of [-300, 0, 999, 4000]) {
      for (const top of [-300, 0, 599, 4000]) {
        for (const width of [0, 30]) {
          const yer = yaziYeri({ left, top, width, height: width }, YAZI, EKRAN);
          expect(yer.left).toBeGreaterThanOrEqual(8);
          expect(yer.left + YAZI.width).toBeLessThanOrEqual(992);
          expect(yer.top).toBeGreaterThanOrEqual(8);
          expect(yer.top + YAZI.height).toBeLessThanOrEqual(592);
        }
      }
    }
  });
});

describe("the window of the marks", () => {
  it("shows who points and at what, and only the last one", async () => {
    let goster: (isaret: EkranIsareti) => void = () => {};
    const dinle = vi.fn(async (haber: typeof goster) => {
      goster = haber;
    });
    await act(async () => render(<IsaretUygulama kabuk={{ dinle }} />));
    expect(document.querySelector(".isaret")).toBeNull();

    const isaret = { left: 10, top: 10, width: 50, height: 20, who: "Claude", text: "Buraya bas" };
    act(() => goster(isaret));
    expect(screen.getByText("Claude")).toBeTruthy();
    expect(screen.getByText("Buraya bas")).toBeTruthy();
    expect(document.querySelector(".isaret-cerceve")).toBeTruthy();

    act(() => goster({ ...isaret, width: 0, height: 0, text: "Şimdi buraya" }));
    expect(screen.queryByText("Buraya bas")).toBeNull();
    expect(document.querySelector(".isaret-cerceve")).toBeNull();
    expect(document.querySelector(".isaret-ok")).toBeTruthy();
  });

  it("comes in without movement for a user who wants none", async () => {
    let goster: (isaret: EkranIsareti) => void = () => {};
    const dinle = async (haber: typeof goster) => {
      goster = haber;
    };
    const isaret = { left: 1, top: 1, width: 5, height: 5, who: "Codex", text: "Burası" };
    await act(async () => render(<IsaretUygulama kabuk={{ dinle }} />));
    act(() => goster(isaret));
    expect(document.documentElement.dataset.hareket).toBe("tam");

    gorunumuKaydet({ ...VARSAYILAN_GORUNUM, azHareket: true });
    act(() => goster({ ...isaret }));

    expect(document.documentElement.dataset.hareket).toBe("az");
    localStorage.clear();
  });

  it("draws what the agent wrote as words, not as a page", async () => {
    let goster: (isaret: EkranIsareti) => void = () => {};
    const dinle = async (haber: typeof goster) => {
      goster = haber;
    };
    await act(async () => render(<IsaretUygulama kabuk={{ dinle }} />));

    act(() => goster({ left: 1, top: 1, width: 5, height: 5, who: "Codex", text: "<b>kalın</b>" }));

    expect(screen.getByText("<b>kalın</b>")).toBeTruthy();
  });
});

describe("the marks of the agents", () => {
  function kur() {
    let yayinla: (olay: Event) => void = () => {};
    const cekirdek = {
      olaylariDinle: (dinleyici: typeof yayinla) => {
        yayinla = dinleyici;
        return () => {};
      },
    };
    const kabuk = { goster: vi.fn(async () => {}), sil: vi.fn(async () => {}) };
    renderHook(() =>
      useIsaretler(cekirdek, kabuk, (oturum) => (oturum === "s-1" ? "Claude" : "Codex")),
    );
    const olay = (oturum: string, govde: Record<string, unknown>) =>
      yayinla({ seq: 0, session_id: oturum, at_ms: 0, ...govde } as Event);
    const isaret = { left: 5, top: 6, width: 7, height: 8, text: "Burası" };
    return { kabuk, olay, isaret };
  }
  const adim = (action: string) => ({
    type: "tool_started",
    tool_use_id: "t",
    tool: "mcp__phoenix__use_computer",
    input: { action, app: "notepad" },
  });

  it("go to the screen with the name of the one who points", () => {
    const { kabuk, olay, isaret } = kur();
    olay("s-1", { type: "computer_pointed", ...isaret });

    expect(kabuk.goster).toHaveBeenCalledExactlyOnceWith({ ...isaret, who: "Claude" });
    expect(kabuk.sil).not.toHaveBeenCalled();
  });

  it.each([
    adim("look"),
    adim("click"),
    { type: "computer_apps", apps: [], stop_key: false },
    { type: "session_ended", reason: "stopped" },
  ])("go away with what the same agent does next: $type", (sonraki) => {
    const { kabuk, olay, isaret } = kur();
    olay("s-1", { type: "computer_pointed", ...isaret });
    olay("s-2", sonraki);
    olay("s-1", adim("point"));
    expect(kabuk.sil).not.toHaveBeenCalled();

    olay("s-1", sonraki);
    olay("s-1", sonraki);

    expect(kabuk.sil).toHaveBeenCalledTimes(1);
  });
});
