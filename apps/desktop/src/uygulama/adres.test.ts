import { describe, expect, it } from "vitest";
import { tasarimKipi } from "./adres";

describe("tasarimKipi", () => {
  it("reads the screen and theme of the design-data mode", () => {
    expect(tasarimKipi("?tasarim=ilk-acilis&tema=acik")).toEqual({
      ekran: "ilk-acilis",
      tema: "acik",
      dil: "tr",
    });
  });

  it("knows the question and secret screen", () => {
    expect(tasarimKipi("?tasarim=soru-sir&tema=koyu")).toEqual({
      ekran: "soru-sir",
      tema: "koyu",
      dil: "tr",
    });
  });

  it("uses the Phoenix theme when none or an unknown one is given", () => {
    expect(tasarimKipi("?tasarim=sohbet")).toEqual({ ekran: "sohbet", tema: "phoenix", dil: "tr" });
    expect(tasarimKipi("?tasarim=sohbet&tema=mor")).toEqual({
      ekran: "sohbet",
      tema: "phoenix",
      dil: "tr",
    });
  });

  it("draws in the design's own language unless another one is named", () => {
    expect(tasarimKipi("?tasarim=sohbet&dil=de")?.dil).toBe("de");
    expect(tasarimKipi("?tasarim=sohbet&dil=xx")?.dil).toBe("tr");
  });

  it("is off without the parameter or for an unknown screen", () => {
    expect(tasarimKipi("")).toBeNull();
    expect(tasarimKipi("?tema=koyu")).toBeNull();
    expect(tasarimKipi("?tasarim=ayarlar")).toBeNull();
  });
});
