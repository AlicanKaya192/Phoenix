import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type EkranOlaylari, ekranAc, sayfaninTusu, type TerminalEkrani } from "./ekran";
import type { TerminalHaberi, TerminalKabugu } from "./kabuk";
import { type EklemeSonucu, EN_UZUN_SECIM, TerminalPaneli } from "./TerminalPaneli";
import { secilenMetin, Terminaller } from "./terminaller";
import { terminalYuksekligi } from "./yukseklik";

afterEach(cleanup);
beforeEach(() => localStorage.clear());

/** A shell that opens at once; what it was asked is kept in order. */
class SahteKabuk implements TerminalKabugu {
  readonly acilanlar: (string | null)[] = [];
  readonly yazilanlar: [number, string][] = [];
  readonly cizilenler: [number, number][] = [];
  readonly kapananlar: number[] = [];
  readonly haberler = new Map<number, (haber: TerminalHaberi) => void>();
  calisan: Record<number, string[]> = {};
  acilir = true;

  ac = async (klasor: string | null, _boyut: unknown, haber: (haber: TerminalHaberi) => void) => {
    if (!this.acilir) {
      throw new Error("no shell");
    }
    this.acilanlar.push(klasor);
    const id = 40 + this.acilanlar.length;
    this.haberler.set(id, haber);
    return { id, shell: "PowerShell" };
  };
  yaz = async (id: number, metin: string) => void this.yazilanlar.push([id, metin]);
  boyutla = async () => {};
  cizildi = async (id: number, bayt: number) => void this.cizilenler.push([id, bayt]);
  calisanlar = async (id: number) => this.calisan[id] ?? [];
  kapat = async (id: number) => void this.kapananlar.push(id);
}

/** Draws nothing; the test types and marks in it. */
function sahteEkranlar() {
  const ekranlar: { olaylar: EkranOlaylari; gosterilen: string[]; kapandi: boolean }[] = [];
  const ac = (_ad: string, olaylar: EkranOlaylari): TerminalEkrani => {
    const kayit = { olaylar, gosterilen: [] as string[], kapandi: false };
    ekranlar.push(kayit);
    return {
      yerlestir: (yer) => yer.append(document.createElement("div")),
      sigdir: () => ({ columns: 80, rows: 24 }),
      goster: (bayt, cizildi) => {
        kayit.gosterilen.push(new TextDecoder().decode(bayt));
        cizildi();
      },
      secimiBirak: () => olaylar.secildi(""),
      odaklan: () => {},
      kapat: () => {
        kayit.kapandi = true;
      },
    };
  };
  return { ekranlar, yukle: async () => ac };
}

function kur(onMesajaEkle?: (metin: string) => Promise<EklemeSonucu>) {
  const kabuk = new SahteKabuk();
  const { ekranlar, yukle } = sahteEkranlar();
  const terminaller = new Terminaller(kabuk, () => {}, yukle);
  const onGizle = vi.fn();
  const ciz = () => (
    <TerminalPaneli
      dolu={false}
      terminaller={terminaller}
      klasor="C:\kod\odyssey"
      onMesajaEkle={onMesajaEkle}
      onGizle={onGizle}
    />
  );
  return { kabuk, ekranlar, terminaller, onGizle, ciz };
}

const sekmesi = (ad: string) => screen.findByRole("button", { name: ad });
const bayt = (metin: string) => new TextEncoder().encode(metin).buffer as ArrayBuffer;

describe("the terminal under the chat", () => {
  it("opens in the chat's folder and passes both ways what is typed and shown", async () => {
    const { kabuk, ekranlar, ciz } = kur();
    render(ciz());

    expect(await sekmesi("PowerShell · odyssey")).toBeTruthy();
    expect(kabuk.acilanlar).toEqual(["C:\\kod\\odyssey"]);
    ekranlar[0]?.olaylar.yazildi("dir\r");
    act(() => kabuk.haberler.get(41)?.(bayt("ğüş")));

    expect(kabuk.yazilanlar).toEqual([[41, "dir\r"]]);
    expect(ekranlar[0]?.gosterilen).toEqual(["ğüş"]);
    // The shell sends no more than it is told was drawn.
    expect(kabuk.cizilenler).toEqual([[41, 6]]);
  });

  it("names the tab after the program in it, but not after the shell's own file", async () => {
    const { ekranlar, ciz } = kur();
    render(ciz());
    await sekmesi("PowerShell · odyssey");

    act(() => ekranlar[0]?.olaylar.adlandi("C:\\Windows\\System32\\powershell.exe"));
    expect(await sekmesi("PowerShell · odyssey")).toBeTruthy();
    act(() => ekranlar[0]?.olaylar.adlandi("npm run dev"));
    expect(await sekmesi("npm run dev · odyssey")).toBeTruthy();
  });

  it("keeps the terminals while the panel is hidden", async () => {
    const { kabuk, ekranlar, terminaller, ciz } = kur();
    const ilk = render(ciz());
    await sekmesi("PowerShell · odyssey");

    ilk.unmount();
    act(() => kabuk.haberler.get(41)?.(bayt("sürüyor")));
    expect(ekranlar[0]?.gosterilen).toEqual(["sürüyor"]);
    expect(kabuk.kapananlar).toEqual([]);
    expect(terminaller.durum().sekmeler).toHaveLength(1);

    render(ciz());
    expect(await sekmesi("PowerShell · odyssey")).toBeTruthy();
    expect(kabuk.acilanlar).toHaveLength(1);
  });

  it("closes at once where nothing runs, and goes with the last shell that ends itself", async () => {
    const { kabuk, ekranlar, onGizle, ciz } = kur();
    render(ciz());
    await sekmesi("PowerShell · odyssey");
    await userEvent.click(screen.getByRole("button", { name: "Yeni terminal" }));
    await waitFor(() => expect(kabuk.acilanlar).toHaveLength(2));

    await userEvent.click(
      screen.getAllByRole("button", { name: "PowerShell terminalini kapat" })[0] as HTMLElement,
    );
    expect(kabuk.kapananlar).toEqual([41]);
    expect(ekranlar[0]?.kapandi).toBe(true);
    expect(onGizle).not.toHaveBeenCalled();

    act(() => kabuk.haberler.get(42)?.("ended"));
    expect(kabuk.kapananlar).toEqual([41]);
    expect(ekranlar[1]?.kapandi).toBe(true);
    expect(onGizle).toHaveBeenCalled();
  });

  it("asks what becomes of a program that runs, and ends none by itself", async () => {
    const { kabuk, onGizle, ciz } = kur();
    render(ciz());
    await sekmesi("PowerShell · odyssey");
    kabuk.calisan = { 41: ["node"] };

    await userEvent.click(screen.getByRole("button", { name: "Terminali kapat" }));
    let soru = await screen.findByRole("dialog", { name: "Terminal kapatılsın mı?" });
    expect(within(soru).getByText("node")).toBeTruthy();
    await userEvent.click(within(soru).getByRole("button", { name: "Seçileni uygula" }));
    expect(kabuk.kapananlar).toEqual([]);
    expect(onGizle).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Terminali kapat" }));
    soru = await screen.findByRole("dialog", { name: "Terminal kapatılsın mı?" });
    await userEvent.click(within(soru).getByRole("radio", { name: "Programı durdur ve kapat" }));
    await userEvent.click(within(soru).getByRole("button", { name: "Seçileni uygula" }));
    expect(kabuk.kapananlar).toEqual([41]);
  });

  it("asks too where the shell does not say what runs", async () => {
    const { kabuk, ciz } = kur();
    const sus = vi.spyOn(console, "error").mockImplementation(() => {});
    render(ciz());
    await sekmesi("PowerShell · odyssey");
    kabuk.calisanlar = async () => {
      throw new Error("no answer");
    };

    await userEvent.click(screen.getByRole("button", { name: "Terminali kapat" }));

    expect(await screen.findByRole("dialog", { name: "Terminal kapatılsın mı?" })).toBeTruthy();
    expect(kabuk.kapananlar).toEqual([]);
    sus.mockRestore();
  });

  it("adds the marked lines to the message only when the user says so", async () => {
    const eklenen = vi.fn(async (): Promise<EklemeSonucu> => ({ durum: "eklendi", gizlenen: 1 }));
    const { ekranlar, ciz } = kur(eklenen);
    render(ciz());
    await sekmesi("PowerShell · odyssey");

    act(() => ekranlar[0]?.olaylar.secildi("FAILED test   \r\n  TOKEN=abc   \r\n\r\n"));
    expect(screen.getByText("Seçili 2 satır")).toBeTruthy();
    expect(eklenen).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Mesaja ekle" }));

    expect(eklenen.mock.calls).toEqual([["FAILED test\n  TOKEN=abc"]]);
    expect((await screen.findByRole("status")).textContent).toBe(
      "Mesajına eklendi. Gizli görünen 1 değer maskelendi.",
    );
    expect(screen.queryByRole("button", { name: "Mesaja ekle" })).toBeNull();
  });

  it("adds nothing without a chat to write in, and no more than a message holds", async () => {
    const { ekranlar, ciz } = kur();
    const ilk = render(ciz());
    await sekmesi("PowerShell · odyssey");
    act(() => ekranlar[0]?.olaylar.secildi("a"));
    const dugme = () => screen.getByRole<HTMLButtonElement>("button", { name: "Mesaja ekle" });
    expect(dugme().disabled).toBe(true);
    ilk.unmount();

    const eklenen = vi.fn(async (): Promise<EklemeSonucu> => ({ durum: "dolu" }));
    const ikinci = kur(eklenen);
    render(ikinci.ciz());
    await sekmesi("PowerShell · odyssey");
    act(() => ikinci.ekranlar[0]?.olaylar.secildi("a".repeat(EN_UZUN_SECIM + 1)));
    expect(dugme().disabled).toBe(true);
    act(() => ikinci.ekranlar[0]?.olaylar.secildi("a"));
    await userEvent.click(dugme());
    // What could not be added stays marked.
    expect(dugme().disabled).toBe(false);
    expect(screen.getByRole("status").textContent).toContain("Önce bir alıntıyı kaldır");
  });

  it("says so when no terminal opens, and tries again on the plus", async () => {
    const { kabuk, ciz } = kur();
    const sus = vi.spyOn(console, "error").mockImplementation(() => {});
    kabuk.acilir = false;
    render(ciz());
    expect((await screen.findByRole("alert")).textContent).toBe("Terminal açılamadı.");

    kabuk.acilir = true;
    await userEvent.click(screen.getByRole("button", { name: "Yeni terminal" }));
    expect(await sekmesi("PowerShell · odyssey")).toBeTruthy();
    sus.mockRestore();
  });
});

describe("the panel's height", () => {
  it("is moved with the keys and kept, and leaves the chat its room", async () => {
    const { ciz } = kur();
    const ilk = render(ciz());
    const kenar = () => screen.getByRole("separator", { name: "Terminalin yüksekliği" });
    expect(kenar().getAttribute("aria-valuenow")).toBe("300");
    kenar().focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowDown}");
    expect(kenar().getAttribute("aria-valuenow")).toBe("316");
    ilk.unmount();

    render(kur().ciz());
    expect(kenar().getAttribute("aria-valuenow")).toBe("316");
    expect(terminalYuksekligi(5_000, 900)).toBe(640);
    expect(terminalYuksekligi(10, 900)).toBe(160);
    expect(terminalYuksekligi(300, 300)).toBe(160);
  });
});

it("reads the marked lines as they are seen", () => {
  expect(secilenMetin("\r\n a  \r\n\r\n  b\t \r\n  \r\n")).toBe(" a\n\n  b");
  expect(secilenMetin("   ")).toBe("");
});

describe("the keys in a terminal", () => {
  const tus = (key: string, ek: KeyboardEventInit = {}) =>
    new KeyboardEvent("keydown", { key, ctrlKey: true, ...ek });

  it("are the program's, but for copying, pasting and Phoenix's own shortcuts", () => {
    expect(sayfaninTusu(tus("c"), false)).toBe(false);
    expect(sayfaninTusu(tus("c"), true)).toBe(true);
    expect(sayfaninTusu(tus("v"), false)).toBe(true);
    expect(sayfaninTusu(tus("T", { shiftKey: true }), false)).toBe(true);
    expect(sayfaninTusu(tus("w"), false)).toBe(false);
    expect(sayfaninTusu(tus("a", { ctrlKey: false }), true)).toBe(false);
    // AltGr is Ctrl and Alt together, and writes a letter.
    expect(sayfaninTusu(tus("v", { altKey: true }), false)).toBe(false);
  });
});

it("draws without a rule of its own in the page, which the window's policy would refuse", () => {
  const kurallar: string[] = [];
  vi.stubGlobal(
    "CSSStyleSheet",
    class {
      replaceSync = (metin: string) => void kurallar.push(metin);
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  Object.defineProperty(document, "adoptedStyleSheets", { value: [], writable: true });
  const yer = document.body.appendChild(document.createElement("div"));
  const olaylar = {
    yazildi: vi.fn(),
    boyutlandi: () => {},
    secildi: () => {},
    adlandi: () => {},
    baglantiAc: () => {},
  };

  const ekran = ekranAc("Terminal", olaylar);
  ekran.yerlestir(yer);

  const [boyutlar, renkler] = kurallar;
  expect(boyutlar).toContain("inline-block");
  expect(renkler).toContain(".xterm-");
  expect(yer.querySelector("textarea")?.getAttribute("aria-label")).toBe("Terminal");
  expect(document.adoptedStyleSheets).toHaveLength(2);
  ekran.kapat();
  expect(document.adoptedStyleSheets).toHaveLength(0);
  expect(yer.childElementCount).toBe(0);
  vi.unstubAllGlobals();
});
