import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TASARIM_EKRANLARI } from "./adres";
import { TasarimKipi } from "./TasarimKipi";

// Every class the design uses for something a user presses.
const BASILAN = [
  ".ibtn",
  ".btn2",
  ".newbtn",
  ".nitem",
  ".proj",
  ".srow",
  ".opt",
  ".thead",
  ".ttl",
  ".model",
  ".send",
  ".lnk",
].join(",");

function erisilebilirAd(oge: Element): string {
  return (oge.getAttribute("aria-label") ?? oge.textContent ?? "").trim();
}

describe.each(TASARIM_EKRANLARI)("the %s screen", (ekran) => {
  it("makes everything pressable a real button", () => {
    const { container } = render(<TasarimKipi ekran={ekran} />);

    const basilanlar = [...container.querySelectorAll(BASILAN)];
    expect(basilanlar.length).toBeGreaterThan(10);
    expect(basilanlar.filter((oge) => oge.tagName !== "BUTTON")).toEqual([]);
  });

  it("names every button, icon buttons included", () => {
    const { container } = render(<TasarimKipi ekran={ekran} />);

    const adsizlar = [...container.querySelectorAll("button")].filter(
      (dugme) => erisilebilirAd(dugme) === "",
    );
    expect(adsizlar).toEqual([]);
  });

  it("reaches every button, field and the message box with the Tab key", async () => {
    const { container } = render(<TasarimKipi ekran={ekran} />);
    const hedefler = [
      ...container.querySelectorAll("button:enabled, textarea:enabled, input:enabled"),
    ];

    const ulasilan = new Set<Element>();
    for (let adim = 0; adim < hedefler.length + 1; adim += 1) {
      await userEvent.tab();
      if (document.activeElement) {
        ulasilan.add(document.activeElement);
      }
    }

    expect(hedefler.filter((hedef) => !ulasilan.has(hedef))).toEqual([]);
  });
});
