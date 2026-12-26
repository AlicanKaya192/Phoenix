import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BASLIK,
  BEKLEYEN_KARTLAR,
  kenar,
  oturumuAc,
  uygulamayiAc,
  yazmaKutusu,
} from "../komutlar/sahteUygulama";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import type { SoketAc, SoketOlaylari } from "../protokol/istemci";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { WebPageReply } from "../protokol/uretilen/WebPageReply";
import type { WebPageRequest } from "../protokol/uretilen/WebPageRequest";
import type { WebPageState } from "../protokol/uretilen/WebPageState";
import { ceviriler } from "./metinler";
import { SekmeKoku, SekmeUygulama } from "./SekmeUygulama";
import { type PencereIsi, SekmeBaglami } from "./sekme";
import { davetiAl } from "./sekmeAcilisi";
import { davetAdresi, davetiOku, SekmeGirisi, tarayiciKabugu } from "./tarayiciKabugu";
import { WebSayfasi } from "./WebSayfasi";

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

const m = ceviriler.tr;
const ADRES = "http://127.0.0.1:47804";
const KAPALI: WebPageState = { on: false, decides: false, address: null, tabs: 0 };
const ACIK: WebPageState = { on: true, decides: false, address: ADRES, tabs: 0 };

class SahteCekirdek {
  istekler: WebPageRequest[] = [];
  durum = KAPALI;
  red: WebPageReply | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "web_page") {
      throw new Error(`unexpected request ${istek.method}`);
    }
    return { type: "web_page", reply: this.cevap(istek.params.request) };
  };

  private cevap(request: WebPageRequest): WebPageReply {
    this.istekler.push(request);
    if (this.red && request.do !== "look") {
      return this.red;
    }
    switch (request.do) {
      case "invite":
        this.durum = { ...this.durum, tabs: this.durum.tabs + 1 };
        return { kind: "invitation", url: `${ADRES}/#kod` };
      case "switch":
        this.durum = request.on ? ACIK : KAPALI;
        break;
      case "let_decide":
        this.durum = { ...this.durum, decides: request.on };
        break;
      case "send_away":
        this.durum = { ...this.durum, tabs: 0 };
        break;
      case "look":
        break;
    }
    return { kind: "state", state: this.durum };
  }

  /** What was asked for beside looking. */
  get degisenler() {
    return this.istekler.filter((istek) => istek.do !== "look");
  }
}

function ayariAc(durum = KAPALI) {
  const cekirdek = new SahteCekirdek();
  cekirdek.durum = durum;
  const kabuk = { hazirla: vi.fn(async () => {}), ac: vi.fn(async (_url: string) => {}) };
  render(<WebSayfasi cekirdek={cekirdek} kabuk={kabuk} />);
  return { cekirdek, kabuk };
}

const anahtar = (name: string) => screen.getByRole("switch", { name });
const dugme = (name: string) => screen.getByRole("button", { name });

describe("the setting in the window", () => {
  it("opens only after what it gives away was read, once the page's files are there", async () => {
    const { cekirdek, kabuk } = ayariAc();
    await userEvent.click(anahtar(m.ayar));
    const pencere = screen.getByRole("dialog", { name: m.uyari.baslik });
    expect(within(pencere).getByText(m.uyari.risk)).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([]);
    kabuk.hazirla.mockImplementation(async () => expect(cekirdek.degisenler).toEqual([]));

    await userEvent.click(within(pencere).getByRole("button", { name: m.uyari.ac }));

    await screen.findByRole("button", { name: m.ac });
    expect(kabuk.hazirla).toHaveBeenCalledOnce();
    expect(cekirdek.degisenler).toEqual([{ do: "switch", on: true }]);
  });

  it("stays closed when the files could not be put there", async () => {
    const { cekirdek, kabuk } = ayariAc();
    kabuk.hazirla.mockRejectedValue(new Error("disk dolu"));
    await userEvent.click(anahtar(m.ayar));
    await userEvent.click(screen.getByRole("button", { name: m.uyari.ac }));

    expect(await screen.findByText(/disk dolu/)).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([]);
  });

  it("opens a tab with a new invitation and the look of the window", async () => {
    localStorage.setItem("phoenix.tema", "acik");
    const { kabuk } = ayariAc(ACIK);

    await userEvent.click(await screen.findByRole("button", { name: m.ac }));

    await waitFor(() => expect(kabuk.ac).toHaveBeenCalledWith(`${ADRES}/#kod/tr/acik`));
  });

  it("lets a tab decide, takes that back and sends the tabs out", async () => {
    const { cekirdek } = ayariAc({ ...ACIK, tabs: 2 });
    await userEvent.click(await screen.findByRole("switch", { name: m.karar }));
    await waitFor(() => expect(anahtar(m.karar).getAttribute("aria-checked")).toBe("true"));
    await userEvent.click(anahtar(m.karar));
    await userEvent.click(dugme(m.cikar));

    await waitFor(() => expect(screen.queryByText(m.sekmeler(2))).toBeNull());
    expect(cekirdek.degisenler).toEqual([
      { do: "let_decide", on: true },
      { do: "let_decide", on: false },
      { do: "send_away" },
    ]);
  });

  it("says why it was refused", async () => {
    const { cekirdek, kabuk } = ayariAc(ACIK);
    cekirdek.red = { kind: "refused", refusal: "not_open" };

    await userEvent.click(await screen.findByRole("button", { name: m.ac }));

    expect(await screen.findByText(new RegExp(m.sorun.not_open))).toBeTruthy();
    expect(kabuk.ac).not.toHaveBeenCalled();
  });

  it("is locked where the policy file closes it", () => {
    const politika: PolicyReport = {
      path: "C:\\politika.json",
      state: { kind: "active" },
      limits: { ...SINIRSIZ, web_page: false },
    };
    render(
      <PolitikaBaglami value={politika}>
        <WebSayfasi
          cekirdek={new SahteCekirdek()}
          kabuk={{ hazirla: async () => {}, ac: async () => {} }}
        />
      </PolitikaBaglami>,
    );
    expect(screen.getByRole<HTMLButtonElement>("switch").disabled).toBe(true);
    expect(screen.getByText(new RegExp(m.politika))).toBeTruthy();
  });
});

describe("the way in", () => {
  it("carries the code, the language and the theme, and takes no others", () => {
    const adres = new URL(davetAdresi(`${ADRES}/#kod`, "pt-BR", "acik"));
    expect(davetiOku(adres.hash)).toEqual({ kod: "kod", dil: "pt-BR", tema: "acik" });
    expect(davetiOku("#kod/xx/../../etc")).toEqual({ kod: "kod", dil: null, tema: null });
    expect(davetiOku("#kod")).toEqual({ kod: "kod", dil: null, tema: null });
    expect(davetiOku("")).toBeNull();
  });

  it("is out of the address and of the history at once", () => {
    const replaceState = vi.fn();

    const davet = davetiAl({ hash: "#kod/ja/koyu", pathname: "/" }, { replaceState });

    expect(davet?.kod).toBe("kod");
    expect(replaceState).toHaveBeenCalledWith(null, "", "/");
    expect(localStorage.getItem("phoenix.dil")).toBe("ja");
    expect(localStorage.getItem("phoenix.tema")).toBe("koyu");
  });

  const DAVET = { kod: "kod", dil: null, tema: null };

  function giris(cevapla: (yol: string, govde: string) => Response) {
    const sor = vi.fn(async (yol: string, govde: string) => cevapla(yol, govde));
    const onHal = vi.fn();
    return {
      sor,
      onHal,
      kapi: new SekmeGirisi({ port: 47804, depo: sessionStorage, sor, onHal }),
    };
  }

  it("trades the code for a key that this tab alone keeps, a reload included", async () => {
    const { kapi, sor, onHal } = giris((yol) =>
      yol === "/gir" ? Response.json({ key: "anahtar" }) : new Response("200 OK"),
    );
    await kapi.gir(DAVET);
    expect(await kapi.baglanti()).toEqual({ port: 47804, token: "anahtar", yol: "konus" });
    expect(sor.mock.calls).toEqual([
      ["/gir", "kod"],
      ["/tani", "anahtar"],
    ]);
    expect(onHal).toHaveBeenLastCalledWith("iceride");
    expect(JSON.stringify(localStorage)).not.toContain("anahtar");

    // Opened again without an invitation, as after a reload.
    await kapi.gir(null);
    expect((await kapi.baglanti()).token).toBe("anahtar");
  });

  it("does not try again with a key that was taken back", async () => {
    sessionStorage.setItem("phoenix.sekme", "eski");
    const { kapi, onHal } = giris(() => new Response("", { status: 403 }));
    const bitti = vi.fn();

    kapi.baglanti().then(bitti, bitti);

    await waitFor(() => expect(onHal).toHaveBeenCalledWith("disarida"));
    expect(bitti).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBe(0);
  });

  it("tries again while Phoenix cannot be reached, and keeps the key", async () => {
    sessionStorage.setItem("phoenix.sekme", "anahtar");
    const { kapi, onHal } = giris(() => {
      throw new TypeError("Failed to fetch");
    });

    await expect(kapi.baglanti()).rejects.toThrow();

    expect(onHal).toHaveBeenCalledWith("kopuk");
    expect(sessionStorage.getItem("phoenix.sekme")).toBe("anahtar");
  });
});

describe("the shell of a tab", () => {
  it("opens https pages in a tab of their own and nothing else", async () => {
    const ac = vi.spyOn(window, "open").mockReturnValue(null);
    const kabuk = tarayiciKabugu({ baglanti: async () => ({ port: 1, token: "t" }) }, () => {});

    await kabuk.disaridaAc("https://example.com/a");
    for (const adres of ["http://example.com", "file:///C:/a", "javascript:alert(1)", "a"]) {
      await expect(kabuk.disaridaAc(adres)).rejects.toThrow();
    }

    expect(ac.mock.calls).toEqual([["https://example.com/a", "_blank", "noopener,noreferrer"]]);
    ac.mockRestore();
  });

  it("leaves what opens a window on the computer to Phoenix", async () => {
    const soyle = vi.fn();
    const kabuk = tarayiciKabugu({ baglanti: async () => ({ port: 1, token: "t" }) }, soyle);

    expect(await kabuk.klasorSec()).toBeNull();
    await kabuk.girisTerminaliAc("claude");

    expect(soyle.mock.calls).toEqual([["kabuk"], ["kabuk"]]);
    expect(kabuk.webSayfasi).toBeUndefined();
    expect(kabuk.onizleme).toBeUndefined();
    expect(kabuk.terminal).toBeUndefined();
    expect(kabuk.bildirim).toBeUndefined();
  });
});

describe("a tab", () => {
  const okuyanSekme = (soyle: (neden: PencereIsi) => void) => (uygulama: ReactNode) => (
    <SekmeBaglami value={{ sekmede: true, kararVerir: false, penceredeYapilir: soyle }}>
      {uygulama}
    </SekmeBaglami>
  );

  it("shows the cards, answers questions and leaves what decides to the window", async () => {
    const cekirdek = await uygulamayiAc(
      "tr",
      okuyanSekme(() => {}),
    );
    await oturumuAc();
    cekirdek.yayinla("s-1", ...BEKLEYEN_KARTLAR);

    expect(await screen.findByText("rm -rf dist")).toBeTruthy();
    // The permission, the secret, the plan and the draft; the question is answered here.
    expect(screen.getAllByText(m.sekme.penceredeCevapla)).toHaveLength(4);
    await userEvent.keyboard("1234");
    for (const secenek of screen.getAllByRole("button", { name: /^\d.*(kez|sorma|Hayır)/ })) {
      expect((secenek as HTMLButtonElement).disabled).toBe(true);
    }
    const cevaplar = cekirdek.istekler.filter(({ method }) => method.startsWith("answer_"));
    expect(cevaplar.map(({ method }) => method)).toEqual(["answer_question"]);
  });

  it("says where the settings are instead of opening them, and still writes messages", async () => {
    const soyle = vi.fn();
    const cekirdek = await uygulamayiAc("tr", okuyanSekme(soyle));

    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));

    expect(soyle).toHaveBeenCalledWith("yetki");
    expect(kenar().getAllByText(BASLIK).length).toBeGreaterThan(0);
    await oturumuAc();
    await userEvent.type(yazmaKutusu(), "merhaba{Enter}");
    await waitFor(() =>
      expect(cekirdek.istekler.some(({ method }) => method === "send_message")).toBe(true),
    );
  });

  function sekmeyiAc(tani: () => Response) {
    let olaylar: SoketOlaylari | undefined;
    const gidenler: { id: number; method: string }[] = [];
    const soketAc: SoketAc = (_adres, _protokoller, haberler) => {
      olaylar = haberler;
      return { gonder: (veri) => void gidenler.push(JSON.parse(veri)), kapat: () => {} };
    };
    sessionStorage.setItem("phoenix.sekme", "anahtar");
    const kok = new SekmeKoku(47804, sessionStorage, async () => tani(), soketAc);
    render(
      <SekmeUygulama kok={kok}>
        <textarea aria-label="taslak" />
      </SekmeUygulama>,
    );
    void kok.cekirdek.baslat();
    const cevapla = (method: string, govde: object) =>
      act(async () => {
        const { id } = gidenler.filter((istek) => istek.method === method).at(-1) ?? { id: 0 };
        olaylar?.mesaj(
          JSON.stringify({ kind: "response", id, result: null, error: null, ...govde }),
        );
      });
    return {
      kok,
      cevapla,
      baglan: () => act(async () => olaylar?.acildi()),
      gidenler,
      olaylar: () => olaylar,
    };
  }

  it("says that something is done in the window when the core refuses it", async () => {
    const { kok, cevapla, baglan, gidenler } = sekmeyiAc(() => new Response("200 OK"));
    await waitFor(() => expect(gidenler).toEqual([]));
    await vi.waitFor(async () => {
      await baglan();
      expect(gidenler.length).toBeGreaterThan(0);
    });
    await cevapla("hello", { result: { type: "hello", protocol_version: 2 } });

    const istek = kok.cekirdek.istek({ method: "resume_all" });
    istek.catch(() => {});
    await waitFor(() => expect(gidenler.at(-1)?.method).toBe("resume_all"));
    await cevapla("resume_all", { error: { code: "forbidden", message: "x", agent_state: null } });

    await expect(istek).rejects.toThrow();
    const not = await screen.findByRole("status");
    expect(not.textContent).toContain(m.sekme.pencerede);
    await userEvent.click(within(not).getByRole("button", { name: m.sekme.kapat }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("may do more once the user has opened that in the window and comes back", async () => {
    const { kok, cevapla, baglan, gidenler } = sekmeyiAc(() => new Response("200 OK"));
    await vi.waitFor(async () => {
      await baglan();
      expect(gidenler.length).toBeGreaterThan(0);
    });
    await cevapla("hello", { result: { type: "hello", protocol_version: 2 } });
    kok.kabuk.girisTerminaliAc("claude");
    expect((await screen.findByRole("status")).textContent).toContain(m.sekme.kabuk);
    kok.cekirdek.istek({ method: "resume_all" }).catch(() => {});
    await waitFor(() => expect(gidenler.at(-1)?.method).toBe("resume_all"));
    await cevapla("resume_all", { error: { code: "forbidden", message: "x", agent_state: null } });
    await screen.findByText(/sekmeye izin ver/);

    act(() => void window.dispatchEvent(new Event("focus")));
    await waitFor(() => expect(gidenler.at(-1)?.method).toBe("web_page"));
    const state = { ...ACIK, decides: true };
    await cevapla("web_page", { result: { type: "web_page", reply: { kind: "state", state } } });

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("that was sent out says so, over what was being written", async () => {
    sekmeyiAc(() => new Response("", { status: 403 }));
    const taslak = screen.getByLabelText<HTMLTextAreaElement>("taslak");

    expect(await screen.findByRole("heading", { name: m.sekme.disarida })).toBeTruthy();
    expect(taslak.isConnected && taslak.closest("[inert]")).toBeTruthy();
  });
});

describe("the texts", () => {
  it("are in every language and name the settings page they are told", () => {
    for (const [dil, { sekme, sekmeler }] of Object.entries(ceviriler)) {
      expect(sekme.yetki("A · B"), dil).toContain("A · B");
      expect(sekme.disaridaAciklama("A · B"), dil).toContain("A · B");
      expect(sekmeler(3), dil).toContain("3");
    }
  });
});
