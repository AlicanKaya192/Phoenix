import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BrowserView } from "../protokol/uretilen/BrowserView";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { IZLEME_ARASI_MS, TarayiciIzleme } from "./TarayiciIzleme";

let view: BrowserView;
const istek = vi.fn(
  async (_: Request): Promise<ResponseBody> => ({ type: "browser", reply: { kind: "view", view } }),
);
const gecir = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "URL",
    Object.assign(URL, { createObjectURL: () => "blob:sayfa", revokeObjectURL: () => {} }),
  );
  istek.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the agent's browser beside the chat", () => {
  it("shows what the agent sees, and keeps the last page through a step and the end", async () => {
    view = { state: "busy" };
    const { unmount } = render(
      <TarayiciIzleme cekirdek={{ istek }} oturum="s-1" onKapat={() => {}} />,
    );
    await gecir(0);
    expect(screen.getByText("Sayfa bekleniyor…")).toBeTruthy();

    view = { state: "shown", site: "ornek.example", png: "cG5n" };
    await gecir(IZLEME_ARASI_MS);
    const resim = screen.getByRole<HTMLImageElement>("img", { name: /ornek\.example/ });
    // The page's policy draws nothing whose address holds the picture itself.
    expect(resim.src).toBe("blob:sayfa");

    view = { state: "busy" };
    await gecir(IZLEME_ARASI_MS);
    expect(screen.getByRole("img", { name: /ornek/ })).toBeTruthy();
    view = { state: "closed" };
    await gecir(IZLEME_ARASI_MS);
    expect(screen.getByRole("img", { name: /ornek/ })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Tarayıcı kapandı");

    unmount();
    const sayi = istek.mock.calls.length;
    await gecir(5 * IZLEME_ARASI_MS);
    expect(istek).toHaveBeenCalledTimes(sayi);
  });
});
