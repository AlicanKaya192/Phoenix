import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Istemci } from "../protokol/istemci";
import type { ComputerUsage } from "../protokol/uretilen/ComputerUsage";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { BilgisayarKarti, SistemSekmesi } from "./Bilgisayar";
import { AJANLAR, OLCUMLER } from "./ornekVeri";
import { olculer, useBilgisayar } from "./useBilgisayar";

const GB = 1024 ** 3;
const olcum = (degisen: Partial<ComputerUsage> = {}): ComputerUsage => ({
  cpu_percent: 30,
  cores: 8,
  memory: { used_bytes: 8 * GB, total_bytes: 32 * GB },
  disk: { used_bytes: 500 * GB, total_bytes: 1000 * GB },
  gpus: [],
  agents: [],
  ...degisen,
});

describe("olculer", () => {
  it("leaves out what the system never tells and keeps the minute's history", () => {
    const satirlar = olculer([olcum({ cpu_percent: null, disk: null }), olcum({ disk: null })]);

    expect(satirlar.map(({ tur, yuzde, gecmis }) => [tur, yuzde, gecmis])).toEqual([
      ["islemci", 30, [30]],
      ["bellek", 25, [25, 25]],
    ]);
  });

  it("shows the graphics card that works, not the idle one that comes first", () => {
    const kartlar = (bir: number, iki: number) =>
      olcum({
        gpus: [
          { name: "Boşta", percent: bir },
          { name: "Çalışan", percent: iki },
        ],
      });

    const gpu = olculer([kartlar(1, 60), kartlar(2, 0)]).find((olcu) => olcu.tur === "gpu");

    expect(gpu).toMatchObject({ ad: "Çalışan", yuzde: 0, gecmis: [60, 0] });
  });
});

describe("the computer in the control room", () => {
  it("writes the amounts the way the design does", () => {
    render(<BilgisayarKarti olcumler={OLCUMLER} />);

    for (const metin of ["%31", "13,7 / 32 GB", "612 / 1.024 GB", "RTX 5070 · %18"]) {
      expect(screen.getByText(metin)).toBeTruthy();
    }
  });

  it("gives a graphics card's long name a line of its own, so the row stays in the card", () => {
    const name = "Intel RaptorLake-S Mobile Graphics Controller";
    render(<BilgisayarKarti olcumler={[olcum({ gpus: [{ name, percent: 3 }] })]} />);

    expect(screen.getByText("GPU").parentElement?.textContent).toBe("GPU%3");
    const ad = screen.getByText("Intel RaptorLake-S");
    expect(ad.closest(".srm")).toBeNull();
    expect(ad.title).toBe(name);
  });

  it("lists each agent's process with its state", () => {
    render(<SistemSekmesi olcumler={OLCUMLER} ajanlar={AJANLAR} />);

    const surecler = within(screen.getByRole("region", { name: "Ajan süreçleri" }));
    expect(surecler.getByText("4 süreç")).toBeTruthy();
    const codex = surecler.getByText("Codex").closest("tr");
    expect(codex?.textContent).toContain("Onay bekliyor%90,3 GB2 dk 14 sn");
    expect(screen.getByText("12 çekirdek")).toBeTruthy();
  });

  it("says so when no agent runs", () => {
    render(<SistemSekmesi olcumler={[olcum()]} ajanlar={[]} />);

    expect(screen.getByText("Çalışan ajan süreci yok.")).toBeTruthy();
    expect(screen.queryByText("Uyku engelleniyor")).toBeNull();
  });
});

function Oda({ cekirdek }: { cekirdek: Pick<Istemci, "istek"> }) {
  return <span>{useBilgisayar(cekirdek, "C:/kod").length}</span>;
}

describe("useBilgisayar", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("measures every second while the window can be seen, and stops with the room", async () => {
    const istek = vi.fn(
      async (_: Request): Promise<ResponseBody> => ({ type: "computer_usage", usage: olcum() }),
    );
    const cekirdek = { istek };
    const gorunmez = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const { unmount } = render(<Oda cekirdek={cekirdek} />);
    const gecsin = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    await gecsin(2_000);
    expect(screen.getByText("3")).toBeTruthy();
    expect(istek.mock.calls[0]?.[0]).toEqual({
      method: "computer_usage",
      params: { folder: "C:/kod" },
    });
    gorunmez.mockReturnValue(true);
    await gecsin(5_000);
    expect(istek).toHaveBeenCalledTimes(3);
    gorunmez.mockReturnValue(false);
    await gecsin(70_000);
    expect(screen.getByText("61")).toBeTruthy();

    unmount();
    const sayi = istek.mock.calls.length;
    await gecsin(5_000);
    expect(istek).toHaveBeenCalledTimes(sayi);
  });
});
