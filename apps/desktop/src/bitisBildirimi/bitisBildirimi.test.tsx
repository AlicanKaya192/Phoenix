import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import type { FinishNoticeReply } from "../protokol/uretilen/FinishNoticeReply";
import type { FinishNoticeRequest } from "../protokol/uretilen/FinishNoticeRequest";
import type { FinishNoticeState } from "../protokol/uretilen/FinishNoticeState";
import type { NoticeOutcome } from "../protokol/uretilen/NoticeOutcome";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { BitisBildirimi } from "./BitisBildirimi";
import { ceviriler } from "./metinler";

afterEach(cleanup);

const SIMDI = new Date(2026, 11, 24, 14, 30);
const ADRES = "https://ornek.example/gizli?anahtar=1";

class SahteCekirdek {
  istekler: FinishNoticeRequest[] = [];
  durum: FinishNoticeState = { on: false, host: null, last: null };
  red: FinishNoticeReply | null = null;
  sonuc: NoticeOutcome = { kind: "delivered" };

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "finish_notice") {
      throw new Error(`unexpected request ${istek.method}`);
    }
    return { type: "finish_notice", reply: this.cevap(istek.params.request) };
  };

  private cevap(request: FinishNoticeRequest): FinishNoticeReply {
    this.istekler.push(request);
    if (this.red && request.do !== "look") {
      return this.red;
    }
    switch (request.do) {
      case "save":
        this.durum = { ...this.durum, host: new URL(request.address).host, last: null };
        break;
      case "switch":
        this.durum = { ...this.durum, on: request.on };
        break;
      case "remove":
        this.durum = { on: false, host: null, last: null };
        break;
      case "try":
        this.durum = {
          ...this.durum,
          last: { at_ms: SIMDI.getTime() - 60_000, outcome: this.sonuc },
        };
        break;
      case "look":
        break;
    }
    return { kind: "state", state: structuredClone(this.durum) };
  }

  get degisenler() {
    return this.istekler.filter((istek) => istek.do !== "look");
  }
}

function ac(durum: Partial<FinishNoticeState> = {}) {
  const cekirdek = new SahteCekirdek();
  cekirdek.durum = { ...cekirdek.durum, ...durum };
  render(<BitisBildirimi cekirdek={cekirdek} simdi={() => SIMDI} />);
  return cekirdek;
}

const anahtar = () =>
  screen.getByRole("switch", { name: "Koşu bitince bir adrese haber ver" }) as HTMLButtonElement;
const dugme = (name: string) => screen.findByRole("button", { name });
const kutu = () => screen.getByRole("textbox", { name: "Adres" });

describe("BitisBildirimi", () => {
  it("is off in a new installation and cannot be switched on without an address", async () => {
    const cekirdek = ac();
    await waitFor(() => expect(cekirdek.istekler).toHaveLength(1));
    expect(anahtar().getAttribute("aria-checked")).toBe("false");
    expect(anahtar().disabled).toBe(true);
    expect(screen.getByText(/Önce bir adres kaydet/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Deneme gönder" })).toBeNull();
  });

  it("takes the address, shows only whose it is, and then can be switched on", async () => {
    const cekirdek = ac();
    await userEvent.type(kutu(), ADRES);
    await userEvent.click(await dugme("Kaydet"));

    expect(await screen.findByText("https://ornek.example/…")).toBeTruthy();
    expect(document.body.innerHTML).not.toContain("gizli");
    await userEvent.click(anahtar());
    expect(await screen.findByText("Gevşetildi")).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([
      { do: "save", address: ADRES },
      { do: "switch", on: true },
    ]);
  });

  it("keeps what was written when the address is not taken, and says why", async () => {
    const cekirdek = ac();
    cekirdek.red = { kind: "refused", refusal: "inner_network" };
    await userEvent.type(kutu(), "https://localhost/{Enter}");

    expect((await screen.findByRole("alert")).textContent).toContain("Yalnızca internetteki");
    expect((kutu() as HTMLInputElement).value).toBe("https://localhost/");
  });

  it("changes the address without telling the one before, and removes it", async () => {
    const cekirdek = ac({ on: true, host: "ornek.example" });
    await userEvent.click(await dugme("Değiştir"));
    expect((kutu() as HTMLInputElement).value).toBe("");
    await userEvent.click(await dugme("Vazgeç"));
    expect(cekirdek.degisenler).toEqual([]);

    await userEvent.click(await dugme("Kaldır"));
    await waitFor(() => expect(anahtar().disabled).toBe(true));
    expect(cekirdek.degisenler).toEqual([{ do: "remove" }]);
  });

  it.each<[NoticeOutcome, string]>([
    [{ kind: "delivered" }, "Son bildirim: ulaştı"],
    [{ kind: "refused", status: 404 }, "HTTP 404"],
    [{ kind: "inner_network" }, "iç ağa çıkıyor"],
  ])("tells what became of a try: %o", async (sonuc, metin) => {
    const cekirdek = ac({ host: "ornek.example" });
    cekirdek.sonuc = sonuc;
    await userEvent.click(await dugme("Deneme gönder"));
    expect((await screen.findByRole("status")).textContent).toContain(metin);
  });

  it("is locked with its reason by the policy file", () => {
    render(
      <PolitikaBaglami
        value={{
          path: "",
          state: { kind: "active" },
          limits: { ...SINIRSIZ, finish_notice: false },
        }}
      >
        <BitisBildirimi cekirdek={new SahteCekirdek()} />
      </PolitikaBaglami>,
    );
    expect(screen.getByText("Politika bitiş bildirimini kapatır.")).toBeTruthy();
    expect(anahtar().disabled).toBe(true);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it.each(Object.entries(ceviriler))("%s has the number and the time in its sentences", (_, m) => {
    expect(m.kabulEdilmedi(503)).toContain("503");
    expect(m.son("SONUC", "ZAMAN")).toMatch(/SONUC.*ZAMAN/);
    expect(m.sorun.not_https).toContain("https://");
  });
});
