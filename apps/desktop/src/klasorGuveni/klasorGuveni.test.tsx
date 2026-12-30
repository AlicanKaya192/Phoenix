import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Istemci, type SoketAc } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";
import type { RequestEnvelope } from "../protokol/uretilen/RequestEnvelope";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RpcError } from "../protokol/uretilen/RpcError";
import type { UntrustedFolder } from "../protokol/uretilen/UntrustedFolder";
import { SekmeBaglami } from "../webSayfasi/sekme";
import { GuvenilenKlasorler } from "./GuvenilenKlasorler";
import { KlasorGuveni } from "./KlasorGuveni";
import { ceviriler } from "./metinler";

afterEach(cleanup);

const m = ceviriler.tr;
const KLASOR: UntrustedFolder = {
  folder: "C:\\kod\\odyssey",
  files: [".claude/settings.json", "../.mcp.json"],
  fingerprint: "ilk",
};
const DEGISEN: UntrustedFolder = { ...KLASOR, files: [".mcp.json"], fingerprint: "ikinci" };
const BASLAT: Request = {
  method: "start_session",
  params: {
    cwd: KLASOR.folder,
    prompt: "merhaba",
    agent: "claude",
    model: null,
    definition_id: null,
  },
};

function guvenilmez(untrusted_folder: UntrustedFolder): RpcError {
  return { code: "folder_not_trusted", message: "refused", agent_state: null, untrusted_folder };
}

/** A core that holds the folder as it is now, and starts a chat in it once that is trusted. */
class SahteCekirdek {
  readonly istekler: Request[] = [];
  simdi: UntrustedFolder | null = KLASOR;
  guvenilen: string | null = null;

  private cevap(istek: Request): ResponseBody | RpcError {
    switch (istek.method) {
      case "hello":
        return { type: "hello", protocol_version: 2 };
      case "trust_folder":
        this.istekler.push(istek);
        if (!this.simdi) {
          return { code: "invalid_request", message: "gone", agent_state: null };
        }
        if (this.simdi.fingerprint !== istek.params.fingerprint) {
          return guvenilmez(this.simdi);
        }
        this.guvenilen = istek.params.fingerprint;
        return { type: "accepted" };
      default:
        this.istekler.push(istek);
        return this.simdi && this.simdi.fingerprint !== this.guvenilen
          ? guvenilmez(this.simdi)
          : { type: "session_started", session_id: "s-1" };
    }
  }

  readonly soketAc: SoketAc = (_adres, _protokoller, olaylar) => {
    queueMicrotask(() => olaylar.acildi());
    return {
      gonder: (veri) => {
        const { id, ...istek } = JSON.parse(veri) as RequestEnvelope;
        const cevap = this.cevap(istek);
        const [result, error] = "code" in cevap ? [null, cevap] : [cevap, null];
        const mesaj = JSON.stringify({ kind: "response", id, result, error });
        queueMicrotask(() => olaylar.mesaj(mesaj));
      },
      kapat: () => {},
    };
  };

  /** The names of what was asked for, in order. */
  sorulanlar() {
    return this.istekler.map((istek) => istek.method);
  }
}

async function ac(sekmede = false) {
  const cekirdek = new SahteCekirdek();
  const istemci = new Istemci(async () => ({ port: 1, token: "t" }), cekirdek.soketAc);
  await istemci.baslat();
  const pencere = <KlasorGuveni cekirdek={istemci} />;
  render(
    sekmede ? (
      <SekmeBaglami value={{ sekmede: true, kararVerir: true, penceredeYapilir: () => {} }}>
        {pencere}
      </SekmeBaglami>
    ) : (
      pencere
    ),
  );
  return { cekirdek, istemci };
}

const dialog = () => screen.findByRole("dialog", { name: m.baslik });
const dugme = (ad: string) => screen.getByRole("button", { name: ad });
const kapandi = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

describe("folder trust", () => {
  it("shows the folder and its files when a request is held for them", async () => {
    const { istemci } = await ac();
    expect(screen.queryByRole("dialog")).toBeNull();
    void istemci.istek(BASLAT).catch(() => {});
    const pencere = within(await dialog());
    expect(pencere.getByText(KLASOR.folder)).toBeTruthy();
    const dosyalar = pencere.getAllByRole("listitem").map((satir) => satir.textContent);
    expect(dosyalar).toEqual(KLASOR.files);
    expect(pencere.queryByRole("link")).toBeNull();
    expect(document.activeElement).toBe(dugme(m.vazgec));
  });

  it("trusts what was shown and sends the same request again", async () => {
    const { cekirdek, istemci } = await ac();
    const cevap = istemci.istek(BASLAT);
    await dialog();
    await userEvent.click(dugme(m.guven));
    expect(await cevap).toEqual({ type: "session_started", session_id: "s-1" });
    expect(cekirdek.istekler).toEqual([
      BASLAT,
      { method: "trust_folder", params: { folder: KLASOR.folder, fingerprint: "ilk" } },
      BASLAT,
    ]);
    await kapandi();
  });

  it("starts nothing when the user gives up", async () => {
    const { cekirdek, istemci } = await ac();
    const sonuc = istemci.istek(BASLAT).catch((hata: unknown) => hata);
    await dialog();
    await userEvent.click(dugme(m.vazgec));
    expect(await sonuc).toMatchObject({ kod: "folder_not_trusted" });
    expect(cekirdek.sorulanlar()).toEqual(["start_session"]);
    await kapandi();
  });

  it("shows the files anew when they changed before the yes", async () => {
    const { cekirdek, istemci } = await ac();
    const cevap = istemci.istek(BASLAT);
    await dialog();
    cekirdek.simdi = DEGISEN;
    await userEvent.click(dugme(m.guven));
    expect((await screen.findByRole("alert")).textContent).toBe(m.degisti);
    expect(screen.getAllByRole("listitem").map((satir) => satir.textContent)).toEqual([
      ".mcp.json",
    ]);
    await userEvent.click(dugme(m.guven));
    expect((await cevap).type).toBe("session_started");
  });

  it("says so when the yes could not be kept", async () => {
    const { cekirdek, istemci } = await ac();
    void istemci.istek(BASLAT).catch(() => {});
    await dialog();
    cekirdek.simdi = null;
    await userEvent.click(dugme(m.guven));
    expect((await screen.findByRole("alert")).textContent).toBe(m.olmadi);
    expect(cekirdek.sorulanlar()).toEqual(["start_session", "trust_folder"]);
  });

  it("asks once for every request that waits for the same folder", async () => {
    const { cekirdek, istemci } = await ac();
    const cevaplar = Promise.all([istemci.istek(BASLAT), istemci.istek(BASLAT)]);
    await dialog();
    await waitFor(() => expect(cekirdek.istekler).toHaveLength(2));
    await userEvent.click(dugme(m.guven));
    expect((await cevaplar).map((cevap) => cevap.type)).toEqual([
      "session_started",
      "session_started",
    ]);
    expect(cekirdek.sorulanlar().filter((ad) => ad === "trust_folder")).toHaveLength(1);
    await kapandi();
  });

  it("has no button for the trust in a tab, and says where it is given", async () => {
    const { istemci } = await ac(true);
    void istemci.istek(BASLAT).catch(() => {});
    const pencere = within(await dialog());
    expect(pencere.getByText(m.sekmede)).toBeTruthy();
    expect(pencere.queryByRole("button", { name: m.guven })).toBeNull();
  });
});

describe("list of trusted folders", () => {
  const listeli = (klasorler: string[]) => {
    let kalan = klasorler;
    return {
      istek: vi.fn(async (istek: Request): Promise<ResponseBody> => {
        if (istek.method === "distrust_folder") {
          kalan = kalan.filter((klasor) => klasor !== istek.params.folder);
          return { type: "accepted" };
        }
        return { type: "trusted_folders", folders: kalan };
      }),
    };
  };

  it("is not there while no folder is trusted", async () => {
    const cekirdek = listeli([]);
    const { container } = render(<GuvenilenKlasorler cekirdek={cekirdek} />);
    await waitFor(() => expect(cekirdek.istek).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });

  it("says so when it cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cekirdek = { istek: vi.fn().mockRejectedValue(new Error("away")) };
    render(<GuvenilenKlasorler cekirdek={cekirdek} />);
    expect(await screen.findByText(m.okunamadi)).toBeTruthy();
  });

  it("takes the trust in one folder back", async () => {
    const cekirdek = listeli([KLASOR.folder, "D:\\is"]);
    render(<GuvenilenKlasorler cekirdek={cekirdek} />);
    await userEvent.click(
      await screen.findByRole("button", { name: `${m.kaldir}: ${KLASOR.folder}` }),
    );
    expect(cekirdek.istek).toHaveBeenCalledWith({
      method: "distrust_folder",
      params: { folder: KLASOR.folder },
    });
    await waitFor(() => expect(screen.queryByText(KLASOR.folder)).toBeNull());
    expect(screen.getByText("D:\\is")).toBeTruthy();
  });
});
