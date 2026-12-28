import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Izin } from "../durum/sohbet";
import { istekSinifi } from "../komutlar/komutlar";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import type { BrowserListing } from "../protokol/uretilen/BrowserListing";
import type { BrowserReply } from "../protokol/uretilen/BrowserReply";
import type { BrowserRequest } from "../protokol/uretilen/BrowserRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { Akis } from "../sohbet/Akis";
import { AracGrubu } from "../sohbet/AracGrubu";
import { aracHedefi } from "../sohbet/arac";
import { IzinKarti } from "../sohbet/IzinKarti";
import { AjanTarayicisi, BAKMA_ARASI_MS } from "./AjanTarayicisi";
import { TARAYICI_ARACI } from "./adim";
import { ORNEK_TARAYICI } from "./ornekTarayici";

/** A core that keeps what it was asked and answers from a list. */
class TarayiciCekirdegi {
  readonly istekler: BrowserRequest[] = [];
  cevap: ((istek: BrowserRequest) => BrowserReply | null) | null = null;

  constructor(public liste: BrowserListing = ORNEK_TARAYICI) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "browser") {
      throw new Error(istek.method);
    }
    const { request } = istek.params;
    if (request.kind !== "look") {
      this.istekler.push(request);
    }
    const reply = this.cevap?.(request) ?? { kind: "listing" as const, listing: this.liste };
    return { type: "browser", reply };
  };
}

const anahtar = () => screen.findByRole("switch", { name: /kendi tarayıcısında/ });
const bas = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

afterEach(() => vi.useRealTimers());

describe("the browser of the agents", () => {
  it("is turned on only after its warning, and off at once", async () => {
    const cekirdek = new TarayiciCekirdegi({ ...ORNEK_TARAYICI, on: false });
    render(<AjanTarayicisi cekirdek={cekirdek} />);
    await waitFor(async () => expect((await anahtar()).hasAttribute("disabled")).toBe(false));
    expect(screen.queryByText("docs.python.org")).toBeNull();

    await userEvent.click(await anahtar());
    const uyari = within(screen.getByRole("dialog"));
    expect(uyari.getByText(/kötü niyetli bir sayfa/)).toBeTruthy();
    expect(uyari.getByText("Microsoft Edge kullanılır.")).toBeTruthy();
    expect(cekirdek.istekler).toEqual([]);
    cekirdek.liste = ORNEK_TARAYICI;
    await userEvent.click(uyari.getByRole("button", { name: "Aç" }));
    expect(await screen.findByRole("region", { name: "Sormadan gidilen siteler" })).toBeTruthy();

    await userEvent.click(await anahtar());
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.istekler).toEqual([
      { kind: "switch", on: true },
      { kind: "switch", on: false },
    ]);
  });

  it("keeps the sites and the time, and says why one was not taken", async () => {
    const cekirdek = new TarayiciCekirdegi();
    render(<AjanTarayicisi cekirdek={cekirdek} />);
    await bas("docs.python.org: kaldır");
    await bas("60 dk");
    const alan = screen.getByRole<HTMLInputElement>("textbox", { name: "Site adı" });
    cekirdek.cevap = ({ kind }) =>
      kind === "add_site" ? { kind: "refused", refusal: "bad_site" } : null;
    await userEvent.type(alan, "a b{Enter}");
    expect(await screen.findByText(/Bir site adı yaz/)).toBeTruthy();
    expect(alan.value).toBe("a b");
    cekirdek.cevap = null;
    await userEvent.clear(alan);
    await userEvent.type(alan, "ornek.example");
    await bas("Ekle");
    await waitFor(() => expect(alan.value).toBe(""));
    expect(cekirdek.istekler).toEqual([
      { kind: "remove_site", site: "docs.python.org" },
      { kind: "set_minutes", minutes: 60 },
      { kind: "add_site", site: "a b" },
      { kind: "add_site", site: "ornek.example" },
    ]);
  });

  it("goes anywhere unasked and writes in closed fields only where the user says so", async () => {
    const cekirdek = new TarayiciCekirdegi();
    render(<AjanTarayicisi cekirdek={cekirdek} />);
    const secenek = (name: string) => screen.findByRole("switch", { name });
    const gizli = "Parola, kod ve ödeme alanlarına yazma";
    expect((await secenek("Her yeni site sorulur")).ariaChecked).toBe("true");
    expect((await secenek(gizli)).ariaChecked).toBe("false");
    expect(screen.getAllByText("Gevşetildi")).toHaveLength(1);

    cekirdek.liste = { ...ORNEK_TARAYICI, visits_unasked: true, writes_secrets: true };
    await userEvent.click(await secenek("Her yeni site sorulur"));
    await waitFor(() => expect(screen.getAllByText("Gevşetildi")).toHaveLength(3));
    await userEvent.click(await secenek(gizli));

    expect(cekirdek.istekler).toEqual([
      { kind: "visit_unasked", on: true },
      { kind: "write_secrets", on: false },
    ]);
    const sinif = (request: BrowserRequest) =>
      istekSinifi({ method: "browser", params: { request } });
    expect(sinif({ kind: "visit_unasked", on: true })).toBe("onay");
    expect(sinif({ kind: "write_secrets", on: true })).toBe("onay");
  });

  it("shows which chats have one open, looks again by itself and closes one", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cekirdek = new TarayiciCekirdegi();
    render(<AjanTarayicisi cekirdek={cekirdek} />);
    const acik = within(await screen.findByRole("region", { name: "Şu an açık: 1" }));
    await userEvent.click(acik.getByRole("button", { name: "Kapat" }));
    expect(cekirdek.istekler).toEqual([{ kind: "close", session_id: "ornek" }]);
    cekirdek.liste = { ...ORNEK_TARAYICI, open: [] };
    await act(() => vi.advanceTimersByTimeAsync(BAKMA_ARASI_MS));
    expect(screen.queryByText("Şu an açık: 1")).toBeNull();
  });

  it("cannot be turned on without a browser or where the policy forbids it", async () => {
    const yok = { ...ORNEK_TARAYICI, on: false, program: null };
    const { unmount } = render(<AjanTarayicisi cekirdek={new TarayiciCekirdegi(yok)} />);
    expect(await screen.findByText(/Edge ya da Google Chrome gerekir/)).toBeTruthy();
    expect((await anahtar()).hasAttribute("disabled")).toBe(true);
    unmount();

    render(
      <PolitikaBaglami.Provider
        value={{
          path: "p",
          state: { kind: "active" },
          limits: { ...SINIRSIZ, agent_browser: false },
        }}
      >
        <AjanTarayicisi cekirdek={new TarayiciCekirdegi()} />
      </PolitikaBaglami.Provider>,
    );
    expect(await screen.findByText("Politika ajan tarayıcısını kapatır.")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Sormadan gidilen siteler" })).toBeNull();
  });

  it("lets no command open more to agents", () => {
    const sinif = (request: BrowserRequest) =>
      istekSinifi({ method: "browser", params: { request } });
    expect(sinif({ kind: "look" })).toBe("okur");
    expect(sinif({ kind: "switch", on: true })).toBe("onay");
    expect(sinif({ kind: "add_site", site: "a" })).toBe("onay");
    expect(istekSinifi({ method: "use_browser", params: { key: "", input: {} } })).toBe("onay");
  });
});

describe("the card of a step in it", () => {
  const izin = (girdi: JsonValue, risk: Izin["risk"] = "normal"): Izin => ({
    tur: "izin",
    istekKimligi: "p-1",
    parmakIzi: "iz",
    arac: TARAYICI_ARACI,
    girdi,
    risk,
    oturumKapsami: null,
    projeKapsami: null,
    karar: null,
    kaynak: null,
    telefonaGitti: false,
  });
  const kart = (deger: Izin) =>
    render(<IzinKarti izin={deger} ajan="claude" etkin={false} onYanit={async () => {}} />);

  it("names the site as Phoenix reads it, with the whole address", () => {
    const url = "https://docs.python.org.kotu.example/3/?a=b";
    kart(izin({ action: "open", url, shown: { site: "docs.python.org.kotu.example" } }));
    expect(
      screen.getByText("Claude, docs.python.org.kotu.example sitesine gitmek istiyor"),
    ).toBeTruthy();
    expect(screen.getByText(url)).toBeTruthy();
  });

  it("says what the page calls a thing, and what is written", () => {
    const shown = { site: "ornek.example", element: "Hesabı sil" };
    kart(izin({ action: "click", mark: 2, shown }, "destructive"));
    expect(screen.getByText("Hesabı sil")).toBeTruthy();
    expect(screen.getByText("Riskli olabilir")).toBeTruthy();
    const yazma = { action: "write", mark: 1, text: "elma", send: true, shown };
    kart(izin(yazma));
    expect(screen.getByRole("region", { name: "Yazılacaklar" }).textContent).toBe("elma");
    expect(aracHedefi(TARAYICI_ARACI, yazma)).toBe("ornek.example · Hesabı sil · elma");
  });
});

describe("the line of a step in it", () => {
  const satir = (girdi: JsonValue, izinsiz?: boolean) => {
    const arac = { kimlik: "t-1", ad: TARAYICI_ARACI, girdi, bitti: true, hatali: false };
    const grup = {
      tur: "araclar" as const,
      araclar: [{ ...arac, ozet: null, izinsiz }],
      sureMs: 1,
    };
    const { container } = render(<AracGrubu grup={grup} />);
    return container.querySelector(".tools-hedef")?.textContent;
  };

  it("does not say that a step was done that was not permitted", () => {
    const url = "http://ornek.example/";
    expect(satir({ action: "open", url })).toBe(`${url} · siteyi açtı`);
    expect(satir({ action: "open", url }, true)).toBe(url);
    expect(satir({ action: "write", mark: 2, text: "gizli" })).toBe("yazdı");
    expect(satir({ action: "write", mark: 2, text: "gizli" }, true)).toBe("Ajan tarayıcısı");
  });

  it("names the tool in the user's words when a rule refuses it, and keeps the text out", () => {
    const shown = { site: "ornek.example", element: "Parola" };
    const girdi = { action: "write", mark: 2, text: "gizli123", shown };
    const { container } = render(
      <Akis
        ogeler={[
          {
            tur: "ajan",
            kimlik: 1,
            ajan: "claude",
            alt: null,
            parcalar: [{ tur: "kuralRed", arac: TARAYICI_ARACI, girdi }],
          },
        ]}
      />,
    );
    const yazi = container.querySelector(".kural")?.textContent;
    expect(yazi).toContain("Bir kural Ajan tarayıcısı çağrısını reddetti");
    expect(yazi).toContain("ornek.example · Parola");
    expect(yazi).not.toContain("gizli123");
  });
});
