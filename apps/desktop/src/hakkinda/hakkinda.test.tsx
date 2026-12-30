import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import disKilit from "../../../../Cargo.lock?raw";
import npmKilidi from "../../package-lock.json";
import kabukKilidi from "../../src-tauri/Cargo.lock?raw";
import { HakkindaSayfasi, surumBilgisi } from "../ayarlar/HakkindaSayfasi";
import { HESAP_RAPORLARI } from "../ayarlar/ornekVeri";
import { PAKETLER } from "./Bildirimler";
import { ceviriler } from "./metinler";

const m = ceviriler.tr;
const onSayfaAc = vi.fn();
const onRehber = vi.fn();
beforeEach(() => vi.clearAllMocks());

const ciz = () =>
  render(
    <HakkindaSayfasi
      surum="0.1.0"
      ajanlar={HESAP_RAPORLARI}
      onSayfaAc={onSayfaAc}
      onRehber={onRehber}
    />,
  );
const bas = (ad: string | RegExp) => fireEvent.click(screen.getByRole("button", { name: ad }));

describe("the page about Phoenix", () => {
  it("copies the versions, and nothing of the user", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    ciz();
    bas(m.kopyala);
    expect(await screen.findByText(m.kopyalandi)).toBeTruthy();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(surumBilgisi("0.1.0", HESAP_RAPORLARI));
    expect(surumBilgisi("0.1.0", HESAP_RAPORLARI)).toMatch(/^Phoenix 0\.1\.0\nClaude Code [\d.]+/);
    vi.unstubAllGlobals();
  });

  it("says so when it could not be copied", async () => {
    const writeText = () => Promise.reject(new Error("no"));
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    ciz();
    bas(m.kopyala);
    expect(await screen.findByText(m.kopyalanamadi)).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("leads to the introduction, to the source and to whose work the voices are", () => {
    ciz();
    bas("Phoenix'i tanı");
    expect(onRehber).toHaveBeenCalledOnce();
    bas(/^Kaynak kodu/);
    bas(m.sayfasi("Whisper"));
    expect(onSayfaAc.mock.calls.flat()).toEqual([
      "https://github.com/AlicanKaya192/Phoenix",
      "https://github.com/openai/whisper",
    ]);
  });

  it("finds a package by its name or license, and shows the notices", async () => {
    ciz();
    bas(/^Açık kaynak bildirimleri/);
    const pencere = within(screen.getByRole("dialog"));
    const ara = pencere.getByRole("textbox", { name: m.ara });
    expect(pencere.getAllByRole("listitem")).toHaveLength(PAKETLER.length);
    fireEvent.change(ara, { target: { value: "OFL" } });
    expect(pencere.getAllByRole("listitem")).toHaveLength(2);
    fireEvent.change(ara, { target: { value: "yok böyle bir şey" } });
    expect(pencere.getByText(m.paketYok)).toBeTruthy();
    fireEvent.click(pencere.getByRole("button", { name: m.alinan }));
    // The notices are a file of their own, which a busy computer takes longer to read.
    await waitFor(() => expect(pencere.getByRole("heading", { name: "Supertonic" })).toBeTruthy(), {
      timeout: 4000,
    });
    fireEvent.click(pencere.getAllByRole("button", { name: m.kapat })[0] as HTMLElement);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("the list of packages", () => {
  it("is of the versions that are locked; run tools/packages.mjs when this fails", () => {
    const crates = [disKilit, kabukKilidi].flatMap((kilit) =>
      [...kilit.matchAll(/name = "(.+)"\r?\nversion = "(.+)"/g)].map(([, ad, v]) => `${ad} ${v}`),
    );
    const paketler = Object.entries(npmKilidi.packages).flatMap(([yol, paket]) =>
      yol === "" ? [] : [`${yol.replace(/^.*node_modules\//, "")} ${paket.version}`],
    );
    const kilitli = new Set([...crates, ...paketler]);
    expect(PAKETLER.filter(([ad, surum]) => !kilitli.has(`${ad} ${surum}`))).toEqual([]);
  });

  it("gives a license for each", () => {
    expect(PAKETLER.length).toBeGreaterThan(400);
    expect(PAKETLER.filter(([, , lisans]) => lisans.trim() === "")).toEqual([]);
  });
});
