import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DilBaglami } from "../dil/dil";
import { SimgeSecici } from "./SimgeSecici";
import { CIZIM_ADLARI, CIZIMLER, RENKLER, type SecilenSimge, simgeOku, simgeYaz } from "./simgeler";

describe("the drawing before a chat's name", () => {
  const onSec = vi.fn();
  const onKapat = vi.fn();
  const ac = (simge: SecilenSimge | null = null) =>
    render(
      <DilBaglami value="tr">
        <SimgeSecici
          baslik="Araba oyunu"
          x={5}
          y={5}
          simge={simge}
          onSec={onSec}
          onKapat={onKapat}
        />
      </DilBaglami>,
    );
  beforeEach(() => vi.clearAllMocks());

  it("comes back as it was kept, and is none where nobody knows it", () => {
    for (const cizim of CIZIM_ADLARI) {
      for (const renk of RENKLER) {
        const yazi = simgeYaz({ cizim, renk });
        // As the core lets it in.
        expect(yazi).toMatch(/^[a-z:_-]{1,40}$/);
        expect(simgeOku(yazi)).toEqual({ cizim, renk });
      }
    }
    for (const yok of [undefined, null, "", "araba", "araba:lacivert", "<b>:mavi"]) {
      expect(simgeOku(yok)).toBeNull();
    }
  });

  it("is drawn inside its box", () => {
    for (const yollar of Object.values(CIZIMLER)) {
      for (const yol of yollar) {
        expect(yol).toMatch(/^[Mm][\d .,\-aAcChHlLmMqQsSvVzZ]+$/);
      }
    }
  });

  it("is picked in a colour, and the box closes", async () => {
    ac();
    expect(screen.queryByRole("button", { name: "Simgeyi kaldır" })).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Mavi" }));
    expect(onSec).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Araba" }));
    expect(onSec.mock.calls).toEqual([["araba:mavi"]]);
    expect(onKapat).toHaveBeenCalledOnce();
  });

  it("is found again, moved to with the arrows and taken away", async () => {
    ac({ cizim: "yildiz", renk: "yesil" });
    expect(screen.getByRole<HTMLInputElement>("radio", { name: "Yeşil" }).checked).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Yıldız" }));
    await userEvent.keyboard("{ArrowRight}{ArrowDown}{Enter}");
    expect(onSec.mock.lastCall).toEqual(["muzik:yesil"]);
    await userEvent.click(screen.getByRole("button", { name: "Simgeyi kaldır" }));
    expect(onSec.mock.lastCall).toEqual([""]);
    onKapat.mockClear();
    await userEvent.keyboard("{Escape}");
    expect(onKapat).toHaveBeenCalledOnce();
  });
});
