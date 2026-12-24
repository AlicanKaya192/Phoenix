import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import {
  BASLIK,
  olay,
  oturumuAc,
  SahteCekirdek,
  uygulamayiAc,
  yazmaKutusu,
} from "../komutlar/sahteUygulama";
import { IstekHatasi } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { resimAcikMi, resmiAc } from "./goruntuTercihi";
import { ResimAyari } from "./ResimAyari";
import { GidenResimler } from "./ResimEkleri";

/** The scripted core on a computer with two windows. */
class ResimliCekirdek extends SahteCekirdek {
  readonly gelenler: Request[] = [];
  desteklenir = true;
  alinir = true;
  kayip = false;
  #sayi = 0;

  constructor() {
    super();
    const temel = this.istek;
    this.istek = (istek) => this.#cevapla(istek, temel);
  }

  async #cevapla(istek: Request, temel: SahteCekirdek["istek"]): Promise<ResponseBody> {
    this.gelenler.push(istek);
    switch (istek.method) {
      case "list_picture_windows":
        return {
          type: "picture_windows",
          windows: this.desteklenir
            ? [
                { id: "7", program: "notepad", title: "notlar.txt" },
                { id: "9", program: "chrome", title: "Rapor" },
              ]
            : null,
        };
      case "take_picture": {
        this.#sayi += 1;
        const picture = {
          id: `r${this.#sayi}`,
          program: "notepad",
          title: "notlar.txt",
          width: 400,
          height: 200,
          png: btoa("resim"),
        };
        return { type: "picture_taken", picture: this.alinir ? picture : null };
      }
      case "forget_picture":
        return { type: "accepted" };
      case "send_message":
        if (this.kayip) {
          throw new IstekHatasi({ code: "invalid_request", message: "gone", agent_state: null });
        }
        return { type: "accepted" };
      default:
        return temel(istek);
    }
  }

  gidenler(): unknown[] {
    return this.gelenler.flatMap((istek) =>
      istek.method === "send_message" ? [istek.params] : [],
    );
  }
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    "URL",
    Object.assign(URL, { createObjectURL: () => "blob:resim", revokeObjectURL: () => {} }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const EKLE = "Ekran görüntüsü ekle";

async function ac(cekirdek = new ResimliCekirdek()): Promise<ResimliCekirdek> {
  resmiAc(true);
  await uygulamayiAc("tr", undefined, cekirdek);
  await oturumuAc(BASLIK);
  return cekirdek;
}

async function resimEkle(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: EKLE }));
  await userEvent.click(await screen.findByRole("button", { name: /^notlar\.txt/ }));
}

describe("the setting", () => {
  it("is off until the user turns it on, and says what it exposes", async () => {
    render(<ResimAyari />);
    const anahtar = screen.getByRole("switch", { name: "Mesaja ekran görüntüsü ekle" });
    expect(anahtar.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByRole("note").textContent).toContain("sırlar ajana gidebilir");
    await userEvent.click(anahtar);
    expect(resimAcikMi()).toBe(true);
    await userEvent.click(anahtar);
    expect(resimAcikMi()).toBe(false);
  });

  it("keeps the button away while it is off", async () => {
    await uygulamayiAc("tr", undefined, new ResimliCekirdek());
    await oturumuAc(BASLIK);
    expect(screen.queryByRole("button", { name: EKLE })).toBeNull();
  });
});

describe("a picture of a window", () => {
  it("is seen first and goes only with the message it was added to", async () => {
    const cekirdek = await ac();
    expect(cekirdek.gelenler.some((istek) => istek.method === "list_picture_windows")).toBe(false);
    await resimEkle();

    await userEvent.click(await screen.findByRole("button", { name: "Büyük göster: notlar.txt" }));
    const pencere = within(screen.getByRole("dialog", { name: "Ajana gidecek görüntü" }));
    expect(pencere.getByRole("img", { name: "notlar.txt" }).getAttribute("src")).toBe("blob:resim");
    await userEvent.keyboard("{Escape}");
    expect(cekirdek.gidenler()).toEqual([]);

    await userEvent.type(yazmaKutusu(), "bu ne?{Enter}");
    await waitFor(() => expect(cekirdek.gidenler()).toHaveLength(1));
    expect(cekirdek.gidenler()[0]).toMatchObject({ text: "bu ne?", pictures: ["r1"] });
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Büyük göster: notlar.txt" })).toBeNull(),
    );

    await userEvent.type(yazmaKutusu(), "peki{Enter}");
    await waitFor(() => expect(cekirdek.gidenler()).toHaveLength(2));
    expect(cekirdek.gidenler()[1]).not.toHaveProperty("pictures");
  });

  it("can be taken out again, and the core lets go of it", async () => {
    const cekirdek = await ac();
    await resimEkle();
    await userEvent.click(await screen.findByRole("button", { name: "Çıkar: notlar.txt" }));
    expect(screen.queryByRole("button", { name: "Büyük göster: notlar.txt" })).toBeNull();
    expect(cekirdek.gelenler.at(-1)).toEqual({ method: "forget_picture", params: { id: "r1" } });
    await userEvent.type(yazmaKutusu(), "selam{Enter}");
    await waitFor(() => expect(cekirdek.gidenler()).toHaveLength(1));
    expect(cekirdek.gidenler()[0]).not.toHaveProperty("pictures");
  });

  it("is not lost with its message when the core has it no more", async () => {
    const cekirdek = await ac();
    await resimEkle();
    cekirdek.kayip = true;
    await userEvent.type(yazmaKutusu(), "bu ne?{Enter}");
    expect(await screen.findByText(/Görüntü artık yerinde değil/)).toBeTruthy();
    expect((yazmaKutusu() as HTMLTextAreaElement).value).toBe("bu ne?");
    expect(screen.getByRole("button", { name: "Büyük göster: notlar.txt" })).toBeTruthy();
  });

  it("says why there is none", async () => {
    const cekirdek = new ResimliCekirdek();
    cekirdek.alinir = false;
    await ac(cekirdek);
    await resimEkle();
    expect((await screen.findByRole("alert")).textContent).toContain("alınamadı");
    await userEvent.keyboard("{Escape}");
    cekirdek.desteklenir = false;
    await userEvent.click(screen.getByRole("button", { name: EKLE }));
    expect((await screen.findByRole("alert")).textContent).toContain("Bu sistemde");
  });

  it("is one of four at most", async () => {
    await ac();
    for (let i = 0; i < 4; i += 1) {
      await resimEkle();
      await waitFor(() =>
        expect(screen.getAllByRole("button", { name: "Çıkar: notlar.txt" })).toHaveLength(i + 1),
      );
    }
    await userEvent.click(screen.getByRole("button", { name: EKLE }));
    expect(screen.getByRole("alert").textContent).toContain("en çok 4");
    expect(screen.queryByRole("button", { name: /Rapor/ })).toBeNull();
  });
});

it("the chat says that pictures went with a message, and of which programs", () => {
  const { ogeler } = sohbetDurumu([
    olay("o", { type: "user_message", text: "bu ne?" }),
    olay("o", {
      type: "pictures_sent",
      pictures: [
        { program: "notepad", width: 400, height: 200 },
        { program: "notepad", width: 10, height: 20 },
      ],
    }),
  ]);
  const mesaj = ogeler[0];
  if (mesaj?.tur !== "kullanici" || !mesaj.resimler) {
    throw new Error("the message has no pictures");
  }
  render(<GidenResimler resimler={mesaj.resimler} />);
  expect(screen.getByText(/2 ekran görüntüsü · notepad$/)).toBeTruthy();
});
