import { describe, expect, it } from "vitest";
import { tasarimKipi } from "./adres";

describe("tasarimKipi", () => {
  it("reads the screen and theme of the design-data mode", () => {
    expect(tasarimKipi("?tasarim=ilk-acilis&tema=acik")).toEqual({
      ekran: "ilk-acilis",
      tema: "acik",
    });
  });

  it("knows the question and secret screen", () => {
    expect(tasarimKipi("?tasarim=soru-sir&tema=koyu")).toEqual({ ekran: "soru-sir", tema: "koyu" });
  });

  it("uses the Phoenix theme when none or an unknown one is given", () => {
    expect(tasarimKipi("?tasarim=sohbet")).toEqual({ ekran: "sohbet", tema: "phoenix" });
    expect(tasarimKipi("?tasarim=sohbet&tema=mor")).toEqual({ ekran: "sohbet", tema: "phoenix" });
  });

  it("is off without the parameter or for an unknown screen", () => {
    expect(tasarimKipi("")).toBeNull();
    expect(tasarimKipi("?tema=koyu")).toBeNull();
    expect(tasarimKipi("?tasarim=ayarlar")).toBeNull();
  });
});
