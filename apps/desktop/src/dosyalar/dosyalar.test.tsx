import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Arac, Parca } from "../durum/sohbet";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { AjanMesaji, BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { KlasorBaglami } from "../sohbet/arac";
import { DosyaAcBaglami } from "./DosyaBaglantisi";
import { YazilanDosyalar } from "./YazilanDosyalar";
import { yazilanlar } from "./yazilanlar";

const KLASOR = "C:\\kod\\proje";

function goster(icerik: ReactNode, dosyaAc: ((yol: string) => Promise<void>) | null) {
  const baglantiAc = vi.fn();
  render(
    <BaglantiAcBaglami value={baglantiAc}>
      <DosyaAcBaglami value={dosyaAc}>
        <KlasorBaglami value={KLASOR}>{icerik}</KlasorBaglami>
      </DosyaAcBaglami>
    </BaglantiAcBaglami>,
  );
  return { baglantiAc };
}

describe("a file named in an answer", () => {
  it.each([
    ["Güncellendi:\nC:\\Users\\A\\Odev_1\\Odev_1.pdf", "C:\\Users\\A\\Odev_1\\Odev_1.pdf"],
    ["Hazır:\n\n`C:\\Users\\A\\.gizli\\ödev son.pdf`", "C:\\Users\\A\\.gizli\\ödev son.pdf"],
    ["**C:\\a\\b.pdf**", "C:\\a\\b.pdf"],
    ["[rapor](file:///C:/a/b.pdf)", "C:\\a\\b.pdf"],
    ["[rapor](C:/a/b.pdf)", "C:\\a\\b.pdf"],
    ["[rapor](docs/b.pdf)", "C:\\kod\\proje\\docs\\b.pdf"],
  ])("is opened by pressing it: %j", async (metin, yol) => {
    const dosyaAc = vi.fn(async () => {});
    const { baglantiAc } = goster(<AjanMesaji metin={metin} />, dosyaAc);

    await userEvent.click(screen.getByRole("link"));

    expect(dosyaAc.mock.calls).toEqual([[yol]]);
    expect(baglantiAc).not.toHaveBeenCalled();
  });

  it("stays text where no file can be opened", () => {
    goster(<AjanMesaji metin={"C:\\a\\b.pdf ve `C:\\a\\c.pdf`"} />, null);

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/C:\\a\\b\.pdf/)).toBeTruthy();
  });

  it("is no path inside a block of code or on another computer", () => {
    goster(
      <AjanMesaji
        metin={"```\nC:\\a\\b.pdf\n```\n\n[x](\\\\\\\\sunucu\\\\b.pdf) [y](//sunucu/b.pdf)"}
      />,
      async () => {},
    );

    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says so when it is gone", async () => {
    goster(<AjanMesaji metin={"C:\\a\\b.pdf"} />, () => Promise.reject(new Error("yok")));

    await userEvent.click(screen.getByRole("link"));

    expect((await screen.findByRole("status")).textContent).toBe("Açılamadı");
  });
});

const arac = (ad: string, girdi: JsonValue, fazla: Partial<Arac> = {}): Arac => ({
  kimlik: `${ad} ${JSON.stringify(girdi)}`,
  ad,
  girdi,
  bitti: true,
  hatali: false,
  ozet: null,
  ...fazla,
});
const araclar = (...hepsi: Arac[]): Parca => ({ tur: "araclar", araclar: hepsi, sureMs: 1 });
const metin = (soz: string): Parca => ({ tur: "metin", metin: soz, seq: 9 }) as Parca;
const yaz = (yol: string, fazla?: Partial<Arac>) =>
  arac("Write", { file_path: yol, content: "a" }, fazla);
const degistir = (yol: string) =>
  arac("Edit", { file_path: yol, old_string: "a", new_string: "b" });

describe("yazilanlar", () => {
  it("names each file once, with whether it was only changed", () => {
    expect(
      yazilanlar(
        [
          araclar(yaz("C:\\kod\\proje\\a.md"), degistir("c:/kod/proje/A.md")),
          araclar(
            degistir("src/b.ts"),
            arac("fileChange", {
              changes: [
                { path: "yeni.ts", kind: "add", diff: "x\n" },
                { path: "eski.ts", kind: "update", diff: "@@ -1 +1 @@\n-a\n+b\n" },
              ],
            }),
          ),
        ],
        KLASOR,
      ),
    ).toEqual([
      { yol: "C:\\kod\\proje\\a.md", degisti: false },
      { yol: "C:\\kod\\proje\\src\\b.ts", degisti: true },
      { yol: "C:\\kod\\proje\\yeni.ts", degisti: false },
      { yol: "C:\\kod\\proje\\eski.ts", degisti: true },
    ]);
  });

  it("leaves out what was not written and what the answer names already", () => {
    expect(
      yazilanlar(
        [
          araclar(
            yaz("C:\\a\\hatali.md", { hatali: true }),
            yaz("C:\\a\\surer.md", { bitti: false }),
            yaz("C:\\a\\yarida.md", { yarida: true }),
            yaz("C:\\a\\izinsiz.md", { izinsiz: true }),
            yaz("C:\\a\\soylenen.md"),
            arac("Read", { file_path: "C:\\a\\okunan.md" }),
          ),
          metin("Hazır: `C:/a/Soylenen.md`"),
        ],
        KLASOR,
      ),
    ).toEqual([]);
  });
});

describe("YazilanDosyalar", () => {
  const dosyalar = ["a.md", "alt\\b.md", "c.md", "d.md", "e.md"].map((ad) => ({
    yol: `${KLASOR}\\${ad}`,
    degisti: ad === "a.md",
  }));

  it("shows three and the rest when asked, and opens the one that is pressed", async () => {
    const dosyaAc = vi.fn(async () => {});
    goster(<YazilanDosyalar dosyalar={dosyalar} />, dosyaAc);

    expect(screen.getAllByRole("button").map((dugme) => dugme.textContent)).toEqual([
      "a.mdGüncellendi",
      "b.mdaltKaydedildi",
      "c.mdKaydedildi",
      "2 dosya daha",
    ]);
    await userEvent.click(screen.getByText("2 dosya daha"));
    await userEvent.click(screen.getByText("e.md"));

    expect(dosyaAc.mock.calls).toEqual([[`${KLASOR}\\e.md`]]);
  });

  it("is not there without a file", () => {
    goster(<YazilanDosyalar dosyalar={[]} />, async () => {});

    expect(screen.queryByRole("list")).toBeNull();
  });
});
