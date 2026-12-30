import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TasarimKipi } from "../uygulama/TasarimKipi";
import css from "./yedek.css?raw";

describe("the design's frames of the backups", () => {
  it("draw the page with the repository its copies may go to", () => {
    render(<TasarimKipi ekran="ayarlar-yedek" />);

    for (const metin of [
      "Phoenix ayarlarının, kurallarının ve oturum geçmişinin yedeği.",
      "Son yedek: bugün 09:00",
      "Bugün 14:40",
      "17 Aralık 09:00",
      "42 MB",
      "Yedek hedefi",
      "D:\\Yedek\\Phoenix",
      "Şifreli her yeni yedek, seçtiğin git deposuna da gider. Hiçbir şeyin üstüne yazılmaz. Son gönderim: 17 Aralık 09:01.",
      "Açılırsa şifreli yedek her çalıştırmada bilgisayarın dışına çıkar.",
      "Sır bulunan yedek yazılmaz; bulgunun yeri gösterilir, içeriği gösterilmez.",
      "Yedeği yalnızca bu bilgisayarın anahtarı açar. Kapalıyken dosyayı eline geçiren herkes okuyabilir.",
      "Anahtarı dışa aktar",
    ]) {
      expect(screen.getByText(metin), metin).toBeTruthy();
    }
    for (const ad of ["Sır taraması", "Şifreleme"]) {
      expect(screen.getByRole("switch", { name: ad }).ariaChecked).toBe("true");
    }
    expect(screen.getAllByText("Sır taraması temiz")).toHaveLength(2);
    expect(screen.getByRole("switch", { name: "Uzak depoya gönder" }).ariaChecked).toBe("false");
  });

  it("draw what a restore would do", () => {
    render(<TasarimKipi ekran="ayarlar-yedek-geri-yukle" />);

    const pencere = within(screen.getByRole("dialog", { name: "Geri yükle · bugün 09:00" }));
    for (const metin of [
      "Önce",
      "Şu anki durumun yedeği alınır",
      "Hiçbir dosya silinmez",
      "Değişecekler",
      "3 oturum eklenir",
    ]) {
      expect(pencere.getByText(metin), metin).toBeTruthy();
    }
    expect(pencere.getAllByText("kapalı")).toHaveLength(4);
  });
});

const kural = (secici: string): string => {
  const bas = css.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
};

// The test page draws nothing, so the rules are read; the page and the dialogs were
// measured in the browser at 960 x 600.
it("a long path, name or reason wraps instead of widening the page", () => {
  for (const secici of [
    ".yed-satir > *",
    ".yed-klasor > span",
    ".yed-haber",
    ".yed-degisim > span",
    ".yed-sorun",
  ]) {
    expect(kural(secici), secici).toContain("overflow-wrap: anywhere");
  }
  expect(kural(".yed-satir")).toContain("minmax(0, 1fr)");
});

it("a long title does not squeeze where a finding is, nor a column a button's word", () => {
  expect(kural(".yed-degisim > .yed-yer")).toContain("flex: none");
  expect(kural(".yed-satir")).toContain("minmax(110px, auto)");
});

it("a dialog stays inside the window and only its lists scroll", () => {
  expect(kural(".yed-pencere")).toContain("max-height: calc(100vh");
  expect(kural(".yed-pencere")).not.toContain("overflow");
  expect(kural(".yed-pencere > *")).toContain("flex: none");
  expect(kural(".yed-pencere > .yed-listeler")).toContain("flex: 0 1 auto");
  expect(kural(".yed-pencere > .yed-listeler")).toContain("overflow: hidden auto");
});

it("the table keeps its height on a long page", () => {
  expect(kural(".yed-tablo")).toContain("flex: none");
});
