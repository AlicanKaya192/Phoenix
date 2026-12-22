import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Istemci } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { KullanimSekmesi, useHarcama } from "./KullanimSekmesi";
import { HARCAMA, HARCAMA_SIMDI, harcayanAjan } from "./ornekVeri";

const ac = (harcama = HARCAMA) =>
  render(<KullanimSekmesi harcama={harcama} oturumAjani={harcayanAjan} simdi={HARCAMA_SIMDI} />);

describe("KullanimSekmesi", () => {
  it("shows today first, against yesterday, and marks the cost as an estimate", () => {
    ac();

    expect(screen.getByText("412k", { selector: ".kul-sayi" })).toBeTruthy();
    expect(screen.getByText("önceki dönemden %9 az")).toBeTruthy();
    expect(screen.getByText("$4,80")).toBeTruthy();
    expect(screen.getByText("tahmin")).toBeTruthy();
    expect(screen.getByText("fiyat bildirmeyen modeller sayılmadı")).toBeTruthy();
    expect(screen.getByText("11 onay · 2 ret")).toBeTruthy();
    const modeller = within(screen.getByRole("region", { name: "Modellere göre" }));
    expect(modeller.getByText("Opus 5.5").closest(".kul-model")?.textContent).toContain("182k%44");
  });

  it("changes every figure with the period", async () => {
    ac();

    await userEvent.click(screen.getByRole("button", { name: "Hafta" }));

    expect(screen.getByText("1.9M")).toBeTruthy();
    expect(screen.getByText("önceki dönemde kullanım yok")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Ay" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(30);
  });

  it("names no price when none was reported", () => {
    ac({ turlar: [], kararlar: [] });

    expect(screen.getByText("—")).toBeTruthy();
    expect(screen.queryByText("tahmin")).toBeNull();
    expect(screen.getByText("Bu dönemde kayıtlı kullanım yok.")).toBeTruthy();
  });

  it("says that local models are free instead of naming a price", () => {
    const turlar = HARCAMA.turlar.map((tur) => ({
      ...tur,
      models: tur.models.map((model) => ({ ...model, cost_micro_usd: null })),
    }));
    render(
      <KullanimSekmesi
        harcama={{ turlar, kararlar: [] }}
        oturumAjani={() => "local"}
        simdi={HARCAMA_SIMDI}
      />,
    );

    expect(screen.getByText("Yerel modeller ücretsizdir")).toBeTruthy();
    expect(screen.queryByText("tahmin")).toBeNull();
    expect(screen.queryByText(/\$/)).toBeNull();
  });
});

function Oda({
  cekirdek,
  acik,
  biten,
}: {
  cekirdek: Pick<Istemci, "istek">;
  acik: boolean;
  biten: number;
}) {
  const harcama = useHarcama(cekirdek, acik, biten, () => HARCAMA_SIMDI);
  return <span>{harcama ? "okundu" : "yok"}</span>;
}

it("useHarcama asks only while the tab is open, and again after a turn", async () => {
  const istek = vi.fn(
    async (_: Request): Promise<ResponseBody> => ({ type: "spending", turns: [], decisions: [] }),
  );
  const cekirdek = { istek };
  const { rerender } = render(<Oda cekirdek={cekirdek} acik={false} biten={0} />);
  expect(istek).not.toHaveBeenCalled();

  await act(async () => rerender(<Oda cekirdek={cekirdek} acik biten={0} />));
  expect(screen.getByText("okundu")).toBeTruthy();
  await act(async () => rerender(<Oda cekirdek={cekirdek} acik biten={1} />));

  expect(istek).toHaveBeenCalledTimes(2);
  expect(istek.mock.calls[0]?.[0]).toEqual({
    method: "spending_since",
    params: { from_ms: new Date(2026, 9, 20).getTime() },
  });
});
