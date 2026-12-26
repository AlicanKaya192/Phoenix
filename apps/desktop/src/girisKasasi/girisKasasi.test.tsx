import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TARAYICI_ARACI } from "../ajanTarayicisi/adim";
import type { Izin } from "../durum/sohbet";
import { istekSinifi } from "../komutlar/komutlar";
import type { LoginListing } from "../protokol/uretilen/LoginListing";
import type { LoginReply } from "../protokol/uretilen/LoginReply";
import type { LoginRequest } from "../protokol/uretilen/LoginRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { IzinKarti } from "../sohbet/IzinKarti";
import { BAKMA_ARASI_MS, GirisKasasi } from "./GirisKasasi";
import { ORNEK_DOLDURMA, ORNEK_KASA } from "./ornekKasa";

/** A core that keeps what it was asked and answers from a list. */
class KasaCekirdegi {
  readonly istekler: LoginRequest[] = [];
  cevap: ((istek: LoginRequest) => LoginReply | null) | null = null;

  constructor(public liste: LoginListing = ORNEK_KASA) {}

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "logins") {
      throw new Error(istek.method);
    }
    const { request } = istek.params;
    if (request.kind !== "look") {
      this.istekler.push(request);
    }
    const reply = this.cevap?.(request) ?? { kind: "listing" as const, listing: this.liste };
    return { type: "logins", reply };
  };
}

const anahtar = () => screen.findByRole("switch", { name: "Otomatik doldurma kasası" });
const bas = async (name: string) => userEvent.click(await screen.findByRole("button", { name }));

afterEach(() => vi.useRealTimers());

describe("the logins agents may fill in", () => {
  it("are turned on only after the warning, and off at once", async () => {
    const cekirdek = new KasaCekirdegi({ ...ORNEK_KASA, on: false, logins: [], fills: [] });
    render(<GirisKasasi cekirdek={cekirdek} />);
    await waitFor(async () => expect((await anahtar()).hasAttribute("disabled")).toBe(false));
    expect(screen.queryByRole("region", { name: "Kayıtlar" })).toBeNull();

    await userEvent.click(await anahtar());
    const uyari = within(screen.getByRole("dialog"));
    expect(uyari.getByText(/doldurduğun site onları alır/)).toBeTruthy();
    expect(cekirdek.istekler).toEqual([]);
    cekirdek.liste = { ...ORNEK_KASA, browser_on: false };
    await userEvent.click(uyari.getByRole("button", { name: "Aç" }));
    expect(await screen.findByText("Odyssey yerel giriş")).toBeTruthy();
    expect(screen.getByText(/Ajan tarayıcısı kapalı/)).toBeTruthy();

    await userEvent.click(await anahtar());
    expect(cekirdek.istekler).toEqual([
      { kind: "switch", on: true },
      { kind: "switch", on: false },
    ]);
  });

  it("take a new one, keep what was typed when it is refused, and forget it when it is kept", async () => {
    const cekirdek = new KasaCekirdegi();
    render(<GirisKasasi cekirdek={cekirdek} />);
    await bas("Kayıt ekle");
    const ad = screen.getByRole("textbox", { name: /Kaydın adı/ });
    expect(document.activeElement).toBe(ad);
    await userEvent.type(ad, "Panel");
    await userEvent.type(screen.getByRole("textbox", { name: "Site" }), "a b");
    const parola = screen.getByLabelText<HTMLInputElement>("Parola");
    expect(parola.type).toBe("password");
    await userEvent.type(parola, "kanarya");
    cekirdek.cevap = ({ kind }) =>
      kind === "add" ? { kind: "refused", refusal: "bad_place" } : null;
    await bas("Kaydet");
    expect(await screen.findByText(/Bir site adı yaz/)).toBeTruthy();
    expect(parola.value).toBe("kanarya");

    cekirdek.cevap = null;
    await bas("Kaydet");
    await waitFor(() => expect(screen.queryByLabelText("Parola")).toBeNull());
    const login = { name: "Panel", place: "a b", username: null, password: "kanarya" };
    expect(cekirdek.istekler).toEqual([
      { kind: "add", login },
      { kind: "add", login },
    ]);
    await bas("Kayıt ekle");
    expect(screen.getByLabelText<HTMLInputElement>("Parola").value).toBe("");
  });

  it("are removed only after a question, also while the vault is off", async () => {
    const cekirdek = new KasaCekirdegi({ ...ORNEK_KASA, on: false });
    render(<GirisKasasi cekirdek={cekirdek} />);
    expect(await screen.findByText("Kasa kapalıyken kayıt eklenemez.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kayıt ekle" })).toBeNull();
    await bas("Odyssey test sunucusu: kaldır");
    expect(screen.getByText(/bu bilgisayardan silinir/)).toBeTruthy();
    await bas("Vazgeç");
    expect(cekirdek.istekler).toEqual([]);
    await bas("Odyssey test sunucusu: kaldır");
    await bas("Kaldır");
    expect(cekirdek.istekler).toEqual([{ kind: "remove", id: "iki" }]);
  });

  it("show by themselves what was filled in and what was not", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const cekirdek = new KasaCekirdegi({ ...ORNEK_KASA, fills: [] });
    render(<GirisKasasi cekirdek={cekirdek} />);
    await screen.findByText("Odyssey yerel giriş");
    expect(screen.queryByRole("region", { name: "Son doldurmalar" })).toBeNull();
    cekirdek.liste = {
      ...ORNEK_KASA,
      fills: [...ORNEK_KASA.fills, { at_ms: 1, place: "", outcome: "sent_elsewhere" }],
    };
    await act(() => vi.advanceTimersByTimeAsync(BAKMA_ARASI_MS));
    const son = within(screen.getByRole("region", { name: "Son doldurmalar" }));
    expect(son.getByText("dolduruldu, sen onayladın")).toBeTruthy();
    expect(son.getByText("doldurulmadı: bu site için kayıt yok")).toBeTruthy();
    expect(son.getByText("tanınmayan adres")).toBeTruthy();
  });

  it("are out of reach of every command", () => {
    const sinif = (request: LoginRequest) => istekSinifi({ method: "logins", params: { request } });
    expect(sinif({ kind: "look" })).toBe("okur");
    expect(sinif({ kind: "switch", on: true })).toBe("onay");
    expect(sinif({ kind: "remove", id: "bir" })).toBe("onay");
  });
});

describe("the card before a form is filled in", () => {
  const kart = (girdi: JsonValue) => {
    const izin: Izin = {
      tur: "izin",
      istekKimligi: "p-1",
      parmakIzi: "iz",
      arac: TARAYICI_ARACI,
      girdi,
      risk: "normal",
      oturumKapsami: null,
      projeKapsami: null,
      karar: null,
      kaynak: null,
      telefonaGitti: false,
    };
    render(<IzinKarti izin={izin} ajan="codex" etkin={false} onYanit={async () => {}} />);
  };
  const giris = ORNEK_DOLDURMA.shown.login;

  it("names the login, the page and where the form goes", () => {
    kart(ORNEK_DOLDURMA);
    expect(
      screen.getByText("Codex, localhost sitesindeki giriş formunu doldurmak istiyor"),
    ).toBeTruthy();
    expect(screen.getByText("Odyssey yerel giriş")).toBeTruthy();
    expect(screen.getByText("localhost:5173/giris")).toBeTruthy();
    expect(screen.getByText("localhost:5173/api/oturum")).toBeTruthy();
    expect(screen.getAllByText("eşleşiyor")).toHaveLength(2);
    expect(screen.getByText("kullanıcı adı, parola")).toBeTruthy();
    expect(screen.getByText(/ajanın kendisi de yazmış olabilir/)).toBeTruthy();
  });

  it("says when the page sends it by itself, and only what is filled in", () => {
    const login = { ...giris, sends_to: [], username: false, is_local: false };
    kart({ ...ORNEK_DOLDURMA, shown: { ...ORNEK_DOLDURMA.shown, login } });
    expect(screen.getByText("sayfanın kendisi gönderir")).toBeTruthy();
    expect(screen.getByText("parola")).toBeTruthy();
    expect(screen.queryByText(/ajanın kendisi de yazmış olabilir/)).toBeNull();
  });

  it("does not take the agent's word for a login", () => {
    kart({ action: "fill", mark: 1, login: giris, shown: { site: "ornek.example" } });
    expect(screen.queryByText("Odyssey yerel giriş")).toBeNull();
  });
});
