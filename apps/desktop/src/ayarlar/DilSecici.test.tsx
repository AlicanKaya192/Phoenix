import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { baslangicDili, DilSaglayici } from "../dil/DilSaglayici";
import { DILLER, type Dil } from "../dil/dil";
import { GenelSayfasi } from "./GenelSayfasi";

beforeEach(() => localStorage.clear());

function ac(ilkDil: Dil = "tr") {
  render(
    <DilSaglayici ilkDil={ilkDil}>
      <GenelSayfasi acilistaBaslat={false} tumu={false} />
    </DilSaglayici>,
  );
}

const liste = () => screen.queryByRole("listbox");
const secenekler = () => within(screen.getByRole("listbox")).getAllByRole("option");
const odakta = () => document.activeElement?.textContent;

describe("the language field", () => {
  it("lists every language in its own name and in the shown language", async () => {
    ac();

    await userEvent.click(screen.getByRole("button", { name: "Dil: Türkçe" }));

    expect(secenekler().map((oge) => oge.textContent)).toEqual([
      "Türkçe",
      "Englishİngilizce",
      "中文Çince",
      "한국어Korece",
      "日本語Japonca",
      "DeutschAlmanca",
      "Português (Brasil)Portekizce (Brezilya)",
      "Bahasa IndonesiaEndonezce",
      "РусскийRusça",
      "FrançaisFransızca",
    ]);
    expect(secenekler().map((oge) => oge.querySelector("b")?.lang)).toEqual([...DILLER]);
    expect(odakta()).toBe("Türkçe");
  });

  it("changes the whole page at once and keeps the choice for the next start", async () => {
    ac();
    await userEvent.click(screen.getByRole("button", { name: "Dil: Türkçe" }));

    await userEvent.click(screen.getByRole("option", { name: /Deutsch/ }));

    expect(liste()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Sprache: Deutsch" }));
    expect(screen.getByText("Beim Hochfahren des Computers starten")).toBeTruthy();
    expect(document.documentElement.lang).toBe("de");
    cleanup();
    expect(baslangicDili(["tr-TR"])).toBe("de");
  });

  it("is opened and walked with the arrow keys; Escape changes nothing", async () => {
    ac();
    await userEvent.tab();

    await userEvent.keyboard("{ArrowDown}");
    expect(odakta()).toBe("Türkçe");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(odakta()).toBe("中文Çince");
    await userEvent.keyboard("{Escape}");

    expect(liste()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Dil: Türkçe" }));
    expect(localStorage.length).toBe(0);
  });
});

describe("baslangicDili", () => {
  const depo = (deger: string | null) => ({ getItem: () => deger });

  it("follows the system until the user picks a language", () => {
    expect(baslangicDili(["fr-CA"], depo(null))).toBe("fr");
    expect(baslangicDili(["fr-CA"], depo("ja"))).toBe("ja");
  });

  it("begins in the language picked in the installer, until another one is picked", () => {
    window.__PHOENIX_DIL__ = "de";
    try {
      expect(baslangicDili(["fr-CA"], depo(null))).toBe("de");
      expect(baslangicDili(["fr-CA"], depo("ja"))).toBe("ja");
      window.__PHOENIX_DIL__ = "xx";
      expect(baslangicDili(["fr-CA"], depo(null))).toBe("fr");
    } finally {
      window.__PHOENIX_DIL__ = undefined;
    }
  });

  it("passes over a value it does not know and a storage it cannot read", () => {
    const kapali = {
      getItem: () => {
        throw new Error("storage is off");
      },
    };
    expect(baslangicDili(["ko"], depo("xx"))).toBe("ko");
    expect(baslangicDili(["ko"], kapali)).toBe("ko");
  });
});
