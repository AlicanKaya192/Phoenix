import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Izin } from "../durum/sohbet";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import { KlasorBaglami } from "../sohbet/arac";
import { IzinKarti } from "../sohbet/IzinKarti";
import { PlanKarti } from "./PlanKarti";
import { BitenAdimSatiri, OnayAyraci, OnaysizSatiri } from "./PlanSatirlari";
import css from "./plan.css?raw";
import type { Plan } from "./planDurumu";

const satir = (text: string, paths: string[], mark: PlanLine["mark"]): PlanLine => ({
  text,
  paths,
  mark,
});

const ILK: Plan = {
  tur: "plan",
  istekKimligi: "p1",
  parmakIzi: "iz",
  satirlar: [
    satir("Konumu sakla", ["app/konum.py", "app/ders/"], "new"),
    satir("Testleri çalıştır", [], "new"),
  ],
  not: null,
  onceki: null,
  onay: null,
  kaynak: null,
};

const DEGISEN: Plan = {
  ...ILK,
  satirlar: [
    satir("Konumu sakla", ["app/konum.py"], "finished"),
    satir("Göç betiği yaz", ["goc.py"], "added"),
    satir("Testleri çalıştır", [], "kept"),
    satir("Notu yaz", ["NOTLAR.md"], "removed"),
  ],
  not: "Eski kayıtlarda alan yok.",
  onceki: { satirlar: ILK.satirlar, anMs: new Date(2026, 11, 23, 14, 52).getTime() },
};

function ciz(plan: Plan, onYanit?: (onay: boolean) => Promise<void>) {
  render(<PlanKarti plan={plan} onYanit={onYanit} />);
}

const dugme = (ad: string) => screen.queryByRole<HTMLButtonElement>("button", { name: ad });
const satirlar = (ad: string) =>
  within(screen.getByRole("list", { name: ad }))
    .getAllByRole("listitem")
    .map((oge) => oge.textContent);

describe("PlanKarti", () => {
  it("shows every step with each file it may write, and what a yes does not cover", () => {
    ciz(ILK, async () => {});

    expect(screen.getByRole("group", { name: "Plan · onay bekliyor" })).toBeTruthy();
    expect(screen.getByText("2 adım")).toBeTruthy();
    expect(satirlar("2 adım")).toEqual([
      "1Konumu saklaapp/konum.pyapp/ders/ · klasörün tamamı",
      "2Testleri çalıştırdosya yazmaz",
    ]);
    expect(screen.getByText(/Kabuk komutları bir adıma bağlanamaz/)).toBeTruthy();
    expect(screen.getByText("Onayladığında planın özeti kaydedilir.")).toBeTruthy();
  });

  it("sends one answer, and can be answered again when it did not arrive", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let birak = (_hata?: Error) => {};
    const onYanit = vi.fn(
      () => new Promise<void>((tamam, red) => (birak = (hata) => (hata ? red(hata) : tamam()))),
    );
    ciz(ILK, onYanit);

    await userEvent.click(dugme("Onayla") as HTMLElement);
    await userEvent.click(dugme("Reddet") as HTMLElement);
    expect(onYanit.mock.calls).toEqual([[true]]);

    birak(new Error("no core"));
    await vi.waitFor(() => expect(dugme("Reddet")?.disabled).toBe(false));
    await userEvent.click(dugme("Reddet") as HTMLElement);
    expect(onYanit.mock.calls).toEqual([[true], [false]]);
  });

  it("asks again for a changed plan, with what changed and what was approved before", async () => {
    ciz(DEGISEN, async () => {});

    expect(
      screen.getByRole("group", { name: "Plan değişti, yeniden onay gerekiyor" }).className,
    ).toContain("x4a-warn");
    expect(screen.getByText(/Eski kayıtlarda alan yok\./).textContent).toContain(
      "Önceki onay geçersiz.",
    );
    expect(screen.getByText("Yeni onaya kadar 2. adım ve sonrası çalışmaz.")).toBeTruthy();
    expect(screen.getByRole("img", { name: "eklendi" }).textContent).toBe("+");
    expect(screen.getByRole("img", { name: "çıkarıldı" }).textContent).toBe("−");
    expect(screen.getByRole("img", { name: "bitti" })).toBeTruthy();
    expect(dugme("Yeniden onayla")).toBeTruthy();

    const ozet = dugme("Onaylanan özet · 14:52") as HTMLElement;
    expect(ozet.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(ozet);
    expect(ozet.getAttribute("aria-expanded")).toBe("true");
    expect(satirlar("Onaylanan özet · 14:52")).toHaveLength(2);
  });

  it("offers no answer where none can be given, and says how the card ended", () => {
    ciz(ILK);
    expect(dugme("Onayla")).toBeNull();

    ciz({ ...ILK, onay: false, kaynak: "timeout" }, async () => {});
    expect(screen.getByRole("group", { name: "Plan onaylanmadı" }).textContent).toContain(
      "zaman aşımı",
    );
    ciz({ ...ILK, onay: false, kaynak: "desktop" }, async () => {});
    expect(screen.getByRole("group", { name: "Plan reddedildi" })).toBeTruthy();
    ciz({ ...ILK, onay: false, kaynak: "plan" }, async () => {});
    expect(screen.getByRole("group", { name: "Plan geçerliliğini yitirdi" })).toBeTruthy();
    ciz({ ...ILK, onay: true, kaynak: "desktop" }, async () => {});
    expect(screen.getByRole("group", { name: "Plan onaylandı" })).toBeTruthy();
    expect(dugme("Onayla")).toBeNull();
  });
});

describe("the lines around a plan", () => {
  it("say that a step did not run, that one is done and that a plan was approved", () => {
    render(
      <KlasorBaglami value="C:\\kod\\odyssey">
        <OnaysizSatiri
          onaysiz={{
            tur: "onaysiz",
            arac: "Write",
            girdi: { file_path: "C:\\kod\\odyssey\\app\\konum.py" },
            adim: 1,
          }}
        />
        <OnaysizSatiri
          onaysiz={{ tur: "onaysiz", arac: "Bash", girdi: { command: "npm test" }, adim: null }}
        />
        <BitenAdimSatiri biten={{ tur: "bitenAdim", adim: 2, metin: "Testleri çalıştır" }} />
        <OnayAyraci onay={{ tur: "planOnayi", kimlik: 1, adim: 4, anMs: 0 }} />
      </KlasorBaglami>,
    );

    expect(screen.getByText("1. adım · app/konum.py")).toBeTruthy();
    expect(screen.getByText("npm test")).toBeTruthy();
    expect(screen.getAllByText("onaysız, çalıştırılmadı")).toHaveLength(2);
    expect(screen.getByText("2. adım bitti")).toBeTruthy();
    expect(screen.getByText("Plan onaylandı · 4 adım · özet kaydedildi")).toBeTruthy();
  });

  it("a permission card the plan closed says why", () => {
    const izin: Izin = {
      tur: "izin",
      istekKimligi: "r1",
      parmakIzi: "iz",
      arac: "Bash",
      girdi: { command: "npm test" },
      risk: "normal",
      oturumKapsami: null,
      karar: "deny",
      kaynak: "plan",
      telefonaGitti: false,
    };
    render(<IzinKarti izin={izin} ajan="claude" etkin={false} />);

    expect(screen.getByText("onaysız, çalıştırılmadı")).toBeTruthy();
  });
});

// The test page draws nothing, so the rules are read.
it("a long step or path breaks and is never cut: it is what the user says yes to", () => {
  expect(css).toMatch(/\.pln-yazi \{[^}]*overflow-wrap: anywhere/);
  expect(css).toMatch(/\.pln-yollar \{[^}]*overflow-wrap: anywhere/);
  expect(css).toMatch(/\.pln-hedef \{[^}]*text-overflow: ellipsis/);
  expect(css).not.toMatch(/\.pln-(yazi|yollar|adimlar) \{[^}]*(nowrap|max-height)/);
});
