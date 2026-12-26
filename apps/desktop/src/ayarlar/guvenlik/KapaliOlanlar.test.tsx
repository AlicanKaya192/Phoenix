import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { KeptClosed } from "../../protokol/uretilen/KeptClosed";
import { KapaliOlanlar } from "./KapaliOlanlar";

const ciz = (acilanlar: KeptClosed[], bekliyor = false) => {
  const onDegistir = vi.fn();
  render(<KapaliOlanlar acilanlar={acilanlar} onDegistir={onDegistir} bekliyor={bekliyor} />);
  return onDegistir;
};
const anahtar = (ad: string) => screen.getByRole("switch", { name: `${ad}: ajanlara açık` });

describe("what agents are kept from", () => {
  it("is all closed at first, and opened only after it is said what that lets them do", async () => {
    const onDegistir = ciz([]);
    const anahtarlar = screen.getAllByRole("switch");
    expect(anahtarlar).toHaveLength(9);
    for (const biri of anahtarlar) {
      expect(biri.getAttribute("aria-checked")).toBe("false");
    }
    expect(screen.queryByText("Gevşetildi")).toBeNull();

    await userEvent.click(anahtar("Dosya Gezgini"));
    const soru = within(screen.getByRole("dialog"));
    expect(soru.getByText(/her dosyayı oradan açabilir, taşıyabilir ve silebilir/)).toBeTruthy();
    await userEvent.click(soru.getByRole("button", { name: "Vazgeç" }));
    expect(onDegistir).not.toHaveBeenCalled();

    await userEvent.click(anahtar("Dosya Gezgini"));
    await userEvent.click(screen.getByRole("button", { name: "Aç" }));
    expect(onDegistir).toHaveBeenCalledExactlyOnceWith(["file_explorer"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says of what is open what it lets agents do, and closes it at once", async () => {
    const onDegistir = ciz(["terminals", "system_keys"]);
    expect(screen.getByText(/komut kurallarına takılmadan/)).toBeTruthy();
    expect(screen.getAllByText("Gevşetildi")).toHaveLength(2);
    await userEvent.click(anahtar("Terminaller"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onDegistir).toHaveBeenCalledExactlyOnceWith(["system_keys"]);
  });

  it("waits while a change is saved", () => {
    ciz([], true);
    expect(anahtar("Parola kutuları").hasAttribute("disabled")).toBe(true);
  });
});
