import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DILLER, type Dil, DilBaglami } from "../dil/dil";
import { ceviriler } from "./metinler";
import { TepsiAdlari } from "./TepsiAdlari";

afterEach(cleanup);

function ciz(dil: Dil, adlandir = vi.fn(async () => {})) {
  const sayfa = render(
    <DilBaglami value={dil}>
      <TepsiAdlari adlandir={adlandir} />
    </DilBaglami>,
  );
  return { adlandir, sayfa };
}

describe("the menu beside the clock", () => {
  it("is named in the language the interface shows", () => {
    const { adlandir } = ciz("de");

    expect(adlandir).toHaveBeenCalledTimes(1);
    expect(adlandir).toHaveBeenCalledWith({ show: "Anzeigen", quit: "Beenden" });
  });

  it("is named anew when the user picks another language", () => {
    const { adlandir, sayfa } = ciz("tr");

    sayfa.rerender(
      <DilBaglami value="ja">
        <TepsiAdlari adlandir={adlandir} />
      </DilBaglami>,
    );

    expect(adlandir.mock.calls).toEqual([
      [{ show: "Göster", quit: "Çık" }],
      [{ show: "表示", quit: "終了" }],
    ]);
  });

  it("keeps the window as it is when the shell does not take the names", async () => {
    const hata = vi.spyOn(console, "error").mockImplementation(() => {});
    const { sayfa } = ciz(
      "en",
      vi.fn(async () => {
        throw new Error("no shell");
      }),
    );

    await waitFor(() => expect(hata).toHaveBeenCalled());
    expect(sayfa.container.innerHTML).toBe("");
    hata.mockRestore();
  });

  it("has a short line of its own in every language", () => {
    for (const dil of DILLER) {
      const { goster, cik } = ceviriler[dil];
      for (const ad of [goster, cik]) {
        expect(ad.trim(), dil).toBe(ad);
        expect(ad.length, dil).toBeGreaterThan(0);
        expect(ad.length, dil).toBeLessThanOrEqual(40);
      }
      expect(goster, dil).not.toBe(cik);
    }
  });
});
