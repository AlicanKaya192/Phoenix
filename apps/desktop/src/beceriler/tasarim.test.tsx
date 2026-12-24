import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TasarimKipi } from "../uygulama/TasarimKipi";
import css from "./beceriler.css?raw";

describe("the design's frames of commands and skills", () => {
  it("draw the library with its folders", () => {
    render(<TasarimKipi ekran="ayarlar-komutlar" />);

    for (const metin of [
      "Bu bilgisayardaki komut ve beceri dosyaları.",
      "Kütüphane",
      "6 komut · 5 beceri",
      "Kütüphane taraması",
      "~/.claude/commands",
      "4 komut",
      "Tarama salt okurdur, hiçbir dosyayı değiştirmez. Son tarama: Bugün 14:40",
      "Komut ve beceriler yalnızca bu bilgisayardaki dosyalardan gelir. Dışarıdan indirme ve pazar yeri yok.",
    ]) {
      expect(screen.getByText(metin), metin).toBeTruthy();
    }
    const satirlar = within(screen.getByRole("list", { name: "Beceriler" })).getAllByRole("button");
    expect(satirlar).toHaveLength(5);
    // One folder, which both of them read.
    expect(satirlar.at(-1)?.textContent).toContain("Codex, GeminiOdyssey");
    // The live page's search is not in the design.
    expect(screen.queryByRole("searchbox", { name: "Komut ve becerilerde ara" })).toBeNull();
  });

  it("draw a file with the difference before it is saved", () => {
    render(<TasarimKipi ekran="ayarlar-komutlar-duzenle" />);

    const metin = screen.getByRole<HTMLTextAreaElement>("textbox", {
      name: "changelog-yaz dosyasının metni",
    });
    expect(metin.value.split("\n")).toHaveLength(7);
    const fark = screen.getByRole("region", { name: "Kaydetmeden önce fark" });
    expect(fark.textContent).toContain("-3. Sürüm numarasını belirle.");
    expect(fark.textContent).toContain("+3. Sürüm numarasını sen seçme, sor.");
    expect(screen.getByRole("button", { name: "Kaydet" })).toBeTruthy();
  });
});

const kural = (secici: string): string => {
  const bas = css.indexOf(`${secici} {`);
  return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
};

// The test page draws nothing, so the rules are read; the widths were measured
// in the browser at 960 x 600.
it("a long name, path, folder or line wraps instead of widening the page", () => {
  for (const secici of [
    ".bcr-baslik h2",
    ".bcr-satir b",
    ".bcr-baslik .bcr-yol",
    ".bcr-hucre",
    ".bcr-klasor > .mono",
    ".bcr-golge,\n.bcr-metin textarea",
    ".bcr-fark .dl > :last-child",
    ".bcr-haber",
    ".bcr-bos",
  ]) {
    expect(kural(secici), secici).toContain("overflow-wrap: anywhere");
  }
  expect(kural(".bcr-satir")).toContain("minmax(0, 1fr)");
});

// With a few hundred files the table was one line high: the page is a column
// that scrolls, and what cuts its own edges shrinks in it before it scrolls.
it("the table, the text and the difference keep their height on a long page", () => {
  expect(kural(".bcr-tablo,\n.bcr-metin,\n.bcr-fark")).toContain("flex: none");
});
