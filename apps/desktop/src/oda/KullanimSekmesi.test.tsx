import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OdemeBaglami } from "../ortak/isSiniri";
import type { Istemci } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { KullanimSekmesi, useHarcama } from "./KullanimSekmesi";
import odaStili from "./oda.css?raw";
import { HARCAMA, HARCAMA_SIMDI, HIZ_HARCAMASI, harcayanAjan, hizinAjani } from "./ornekVeri";

const ac = (harcama = HARCAMA, odemeli = true) =>
  render(
    <OdemeBaglami value={odemeli}>
      <KullanimSekmesi harcama={harcama} oturumAjani={harcayanAjan} simdi={HARCAMA_SIMDI} />
    </OdemeBaglami>,
  );

describe("KullanimSekmesi", () => {
  it("shows no money to somebody with a membership", () => {
    ac(undefined, false);
    expect(screen.queryByText("Tahmini tutar")).toBeNull();
    expect(document.body.textContent).not.toContain("$");
  });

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
      <OdemeBaglami value={true}>
        <KullanimSekmesi
          harcama={{ turlar, kararlar: [] }}
          oturumAjani={() => "local"}
          simdi={HARCAMA_SIMDI}
        />
      </OdemeBaglami>,
    );

    expect(screen.getByText("Yerel modeller ücretsizdir")).toBeTruthy();
    expect(screen.queryByText("tahmin")).toBeNull();
    expect(screen.queryByText(/\$/)).toBeNull();
  });
});

// The test page lays nothing out, so the rule itself is read.
it("lets the tab scroll in a low window instead of squeezing its cards", () => {
  const bas = odaStili.indexOf(".kul-grid {");
  expect(odaStili.slice(bas, odaStili.indexOf("}", bas))).toContain("grid-auto-rows: max-content");
});

describe("the speed", () => {
  const hiziAc = async (harcama = HIZ_HARCAMASI) => {
    render(<KullanimSekmesi harcama={harcama} oturumAjani={hizinAjani} simdi={HARCAMA_SIMDI} />);
    await userEvent.click(screen.getByRole("button", { name: "Hız" }));
  };
  const satirlar = (tablo: string) =>
    within(screen.getByRole("table", { name: tablo }))
      .getAllByRole("row")
      .map((satir) => [...satir.children].map((hucre) => hucre.textContent));

  it("shows the medians and says in how many turns a value was missing", async () => {
    await hiziAc();
    const kart = (ad: string) => screen.getByRole("region", { name: ad }).textContent;
    expect(kart("İlk token süresi")).toBe("İlk token süresi1,1 snmedyan2 turda değer yok");
    expect(kart("Token/sn")).toBe("Token/sn55medyan2 turda değer yok");
    expect(kart("Önbellek isabeti")).toBe("Önbellek isabeti%69medyan2 turda değer yok");
  });

  it("writes that a value was not told instead of a number", async () => {
    await hiziAc();
    expect(satirlar("Modellere göre")).toContainEqual([
      "Cxgpt-5-codexCodex",
      "yok",
      "yok",
      "%60",
      "2",
    ]);
    expect(satirlar("Son turlar")[1]).toEqual(["14:54:05", "CxCodex", "yok", "yok", "%62", "3.2k"]);
    expect(satirlar("Son turlar")).toHaveLength(8);
  });

  it("looks at the last hour first, and at today when asked", async () => {
    await hiziAc({
      ...HIZ_HARCAMASI,
      turlar: HIZ_HARCAMASI.turlar.map((tur) => ({ ...tur, at_ms: tur.at_ms - 3 * 3_600_000 })),
    });
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByText("—")).toHaveLength(3);
    await userEvent.click(screen.getByRole("button", { name: "Bugün" }));
    expect(satirlar("Son turlar")).toHaveLength(8);
  });

  it("goes back to the tokens", async () => {
    await hiziAc();
    await userEvent.click(screen.getByRole("button", { name: "Token" }));
    expect(screen.getByText("Kullanılan token")).toBeTruthy();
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
