import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { PolitikaBaglami, SINIRSIZ } from "../politika/kilitler";
import type { LocalApiReply } from "../protokol/uretilen/LocalApiReply";
import type { LocalApiRequest } from "../protokol/uretilen/LocalApiRequest";
import type { LocalApiState } from "../protokol/uretilen/LocalApiState";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { ceviriler } from "./metinler";
import { YerelApi } from "./YerelApi";

afterEach(cleanup);

const ANAHTAR = "phx_read_ornek";

class SahteCekirdek {
  istekler: LocalApiRequest[] = [];
  durum: LocalApiState = { on: false, address: null, keys: [] };
  red: LocalApiReply | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "local_api") {
      throw new Error(`unexpected request ${istek.method}`);
    }
    return { type: "local_api", reply: this.cevap(istek.params.request) };
  };

  private cevap(request: LocalApiRequest): LocalApiReply {
    this.istekler.push(request);
    if (this.red && request.do !== "look") {
      return this.red;
    }
    const { keys } = this.durum;
    switch (request.do) {
      case "copy_key":
        return { kind: "key", value: ANAHTAR };
      case "switch":
        this.durum = {
          on: request.on,
          address: request.on ? "127.0.0.1:47800" : null,
          keys,
        };
        break;
      case "make_key":
        this.durum = { ...this.durum, keys: [...new Set([...keys, request.key])] };
        break;
      case "remove_key":
        this.durum = { ...this.durum, keys: keys.filter((key) => key !== request.key) };
        break;
      case "look":
        break;
    }
    return { kind: "state", state: structuredClone(this.durum) };
  }

  /** What was asked for beside looking. */
  get degisenler() {
    return this.istekler.filter((istek) => istek.do !== "look");
  }
}

function ac(durum: Partial<LocalApiState> = {}) {
  const cekirdek = new SahteCekirdek();
  cekirdek.durum = { ...cekirdek.durum, ...durum };
  render(<YerelApi cekirdek={cekirdek} />);
  return cekirdek;
}

const ACIK: LocalApiState = { on: true, address: "127.0.0.1:47800", keys: ["read"] };
const anahtar = () =>
  screen.getByRole("switch", { name: "Bu bilgisayardaki betikler Phoenix'e sorabilsin" });
const dugme = (name: string) => screen.getByRole("button", { name });

describe("the switch", () => {
  it("is off and tells nothing of keys in a new installation", async () => {
    const cekirdek = ac();

    await waitFor(() => expect(cekirdek.istekler).toEqual([{ do: "look" }]));
    expect(anahtar().getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByText("Okuma anahtarı")).toBeNull();
  });

  it("opens only after what it gives away was read, and closes at once", async () => {
    const cekirdek = ac();
    await userEvent.click(anahtar());
    const pencere = screen.getByRole("dialog", { name: "Yerel API'yi aç" });
    expect(within(pencere).getByText(/bütün sohbetlerini okuyabilir/)).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Vazgeç");

    await userEvent.click(within(pencere).getByRole("button", { name: "Vazgeç" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.degisenler).toEqual([]);

    await userEvent.click(anahtar());
    await userEvent.click(dugme("Aç"));
    expect(await screen.findByText("127.0.0.1:47800")).toBeTruthy();
    expect(screen.getByText("Gevşetildi")).toBeTruthy();
    // Opened, it still has no key.
    expect(screen.getAllByText("oluşturulmadı")).toHaveLength(2);

    await userEvent.click(anahtar());
    await waitFor(() => expect(screen.queryByText("127.0.0.1:47800")).toBeNull());
    expect(cekirdek.degisenler).toEqual([
      { do: "switch", on: true },
      { do: "switch", on: false },
    ]);
  });

  it("says so when it could not be looked at", async () => {
    render(<YerelApi cekirdek={{ istek: () => Promise.reject(new Error("kopuk")) }} />);
    expect((await screen.findByRole("alert")).textContent).toBe("Yerel API okunamadıkopuk");
  });

  it("says so when no port was free", async () => {
    ac({ ...ACIK, address: null });
    expect(await screen.findByText(/Boş port bulunamadı/)).toBeTruthy();
  });

  it("is locked with its reason by the policy file", async () => {
    const politika: PolicyReport = {
      path: "",
      state: { kind: "active" },
      limits: { ...SINIRSIZ, local_api: false },
    };
    const cekirdek = new SahteCekirdek();
    render(
      <PolitikaBaglami value={politika}>
        <YerelApi cekirdek={cekirdek} />
      </PolitikaBaglami>,
    );
    expect(screen.getByText("Politika yerel API'yi kapatır.")).toBeTruthy();
    expect((anahtar() as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("the keys", () => {
  it("are made, renewed and removed one by one", async () => {
    const cekirdek = ac(ACIK);
    await userEvent.click(
      await screen.findByRole("button", { name: "Bildirim anahtarı: Oluştur" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Bildirim anahtarı: Yenile" }));
    await userEvent.click(dugme("Okuma anahtarı: Kaldır"));

    expect(await screen.findByRole("button", { name: "Okuma anahtarı: Oluştur" })).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([
      { do: "make_key", key: "notify" },
      { do: "make_key", key: "notify" },
      { do: "remove_key", key: "read" },
    ]);
  });

  it("go to the clipboard and never on the screen", async () => {
    const kullanici = userEvent.setup();
    ac(ACIK);
    await kullanici.click(await screen.findByRole("button", { name: "Okuma anahtarı: Kopyala" }));

    expect(await screen.findByRole("button", { name: "Okuma anahtarı: Kopyalandı" })).toBeTruthy();
    expect(await navigator.clipboard.readText()).toBe(ANAHTAR);
    expect(document.body.innerHTML).not.toContain(ANAHTAR);
  });

  it("say why nothing has changed", async () => {
    const cekirdek = ac(ACIK);
    cekirdek.red = { kind: "refused", refusal: "vault_failed" };
    await userEvent.click(await screen.findByRole("button", { name: "Okuma anahtarı: Yenile" }));

    const uyari = await screen.findByRole("alert");
    expect(uyari.textContent).toContain("Yerel API değişmedi");
    expect(uyari.textContent).toContain("anahtarlığı cevap vermedi");
  });
});

describe("the texts", () => {
  it.each(Object.entries(ceviriler))("%s names the header and what limits it", (_, metin) => {
    expect(metin.nasil("X-Baslik")).toContain("X-Baslik");
    expect(metin.uyari.korumalar).toHaveLength(4);
    expect(metin.uyari.korumalar[0]).toContain("127.0.0.1");
  });
});
