import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import type { BridgeReply } from "../protokol/uretilen/BridgeReply";
import type { BridgeRequest } from "../protokol/uretilen/BridgeRequest";
import type { BridgeState } from "../protokol/uretilen/BridgeState";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { Akis } from "../sohbet/Akis";
import { KOPRU_YOK, Kopru } from "./Kopru";
import { ceviriler } from "./metinler";

afterEach(cleanup);

const m = ceviriler.tr;
const BELIRTEC = "123456:ornek-belirtec-ornek";
const BOTLU: BridgeState = { ...KOPRU_YOK, bot: "ornek_bot" };
const BEN = { id: "1", name: m.ben, is_user: true };

class SahteCekirdek {
  istekler: BridgeRequest[] = [];
  durum = KOPRU_YOK;
  red: BridgeReply | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method !== "bridge") {
      throw new Error(`unexpected request ${istek.method}`);
    }
    return { type: "bridge", reply: this.cevap(istek.params.request) };
  };

  private cevap(request: BridgeRequest): BridgeReply {
    this.istekler.push(request);
    if (this.red && request.do !== "look") {
      return this.red;
    }
    switch (request.do) {
      case "save_token":
        this.durum = BOTLU;
        break;
      case "switch":
        this.durum = { ...this.durum, on: request.on };
        break;
      case "set_start":
        this.durum = { ...this.durum, agent: request.agent, folder: request.folder };
        break;
      case "keep_permissions":
        this.durum = { ...this.durum, keeps_permissions: request.on };
        break;
      case "let_in": {
        const { name, is_user } = request;
        const invitation = { code: "K7MPQ2XD", name, is_user, until_ms: 0 };
        this.durum = { ...this.durum, invitation };
        break;
      }
      case "send_out": {
        const people = this.durum.people.filter(({ id }) => id !== request.id);
        this.durum = { ...this.durum, people };
        break;
      }
      case "cancel_let_in":
        this.durum = { ...this.durum, invitation: null };
        break;
      case "remove":
        this.durum = KOPRU_YOK;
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

function ac(durum = KOPRU_YOK, klasor: string | null = "C:\\kod") {
  const cekirdek = new SahteCekirdek();
  cekirdek.durum = durum;
  const klasorSec = vi.fn(async () => klasor);
  render(<Kopru cekirdek={cekirdek} klasorSec={klasorSec} />);
  return { cekirdek, klasorSec };
}

const dugme = (name: string) => screen.findByRole("button", { name });

describe("setting the bridge up", () => {
  it("begins with the bot, and forgets the token on the page once it is kept", async () => {
    const { cekirdek } = ac();
    expect(screen.getByRole<HTMLButtonElement>("switch", { name: m.ayar }).disabled).toBe(true);
    const alan = screen.getByLabelText<HTMLInputElement>(m.belirtec);
    expect(alan.type).toBe("password");

    await userEvent.type(alan, BELIRTEC);
    await userEvent.click(await dugme(m.kaydet));

    expect(await screen.findByText("@ornek_bot")).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([{ do: "save_token", token: BELIRTEC }]);
    expect(document.body.innerHTML).not.toContain(BELIRTEC);
  });

  it("keeps the token on the page when it was not taken, and says why", async () => {
    const { cekirdek } = ac();
    cekirdek.red = { kind: "refused", refusal: "token_refused" };
    await userEvent.type(screen.getByLabelText(m.belirtec), BELIRTEC);
    await userEvent.click(await dugme(m.kaydet));

    expect(await screen.findByText(new RegExp(m.sorun.token_refused))).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>(m.belirtec).value).toBe(BELIRTEC);
  });

  it("opens only after what it gives away was read", async () => {
    const { cekirdek } = ac(BOTLU);
    await screen.findByText("@ornek_bot");
    await userEvent.click(screen.getByRole("switch", { name: m.ayar }));
    const pencere = screen.getByRole("dialog", { name: m.uyari.baslik });
    expect(within(pencere).getByText(m.uyari.risk)).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([]);

    await userEvent.click(within(pencere).getByRole("button", { name: m.uyari.ac }));

    await waitFor(() =>
      expect(cekirdek.degisenler).toEqual([{ do: "switch", on: true, language: "tr" }]),
    );
  });
});

describe("who may write", () => {
  it("is the user first, by a code they write to the bot", async () => {
    const { cekirdek } = ac(BOTLU);
    await userEvent.click(await dugme(m.kodAl));

    expect(await screen.findByText("K7MPQ2XD")).toBeTruthy();
    expect(cekirdek.degisenler).toEqual([{ do: "let_in", name: m.ben, is_user: true }]);
    await userEvent.click(await dugme(m.vazgec));
    await waitFor(() => expect(screen.queryByText("K7MPQ2XD")).toBeNull());
  });

  it("can be somebody else by name, after a word about the subscription", async () => {
    const { cekirdek } = ac({ ...BOTLU, people: [BEN] });
    expect(await screen.findByText(m.baskasiUyari)).toBeTruthy();
    await userEvent.click(await dugme(m.ekle));
    expect((await dugme(m.kodAl)).hasAttribute("disabled")).toBe(true);
    await userEvent.type(screen.getByLabelText(m.adi), "Ayşe");
    await userEvent.click(await dugme(m.kodAl));

    await screen.findByText("K7MPQ2XD");
    expect(cekirdek.degisenler).toEqual([{ do: "let_in", name: "Ayşe", is_user: false }]);
  });

  it("ends with a press", async () => {
    const { cekirdek } = ac({ ...BOTLU, people: [BEN] });
    await userEvent.click(await dugme(`${m.cikar}: ${m.ben}`));
    await waitFor(() => expect(screen.queryByText(m.sen)).toBeNull());
    expect(cekirdek.degisenler).toEqual([{ do: "send_out", id: "1" }]);
  });
});

describe("the permissions the user has given", () => {
  it("hold from there only once the user is in and says so", async () => {
    const { cekirdek } = ac({ ...BOTLU, people: [BEN] });
    const anahtar = await screen.findByRole("switch", { name: m.izinler });
    expect(anahtar.getAttribute("aria-checked")).toBe("false");

    await userEvent.click(anahtar);

    await waitFor(() => expect(anahtar.getAttribute("aria-checked")).toBe("true"));
    expect(cekirdek.degisenler).toEqual([{ do: "keep_permissions", on: true }]);
  });

  it("are not offered before that", async () => {
    ac(BOTLU);
    await screen.findByText("@ornek_bot");
    expect(screen.queryByRole("switch", { name: m.izinler })).toBeNull();
  });
});

describe("the agent of a new chat", () => {
  it("gets a folder with the choice when it cannot work without one", async () => {
    const { cekirdek, klasorSec } = ac(BOTLU);
    await userEvent.click(await dugme("Codex"));

    await screen.findByText("C:\\kod");
    expect(klasorSec).toHaveBeenCalledOnce();
    expect(cekirdek.degisenler).toEqual([{ do: "set_start", agent: "codex", folder: "C:\\kod" }]);
    expect(screen.queryByRole("button", { name: m.projesizYap })).toBeNull();
  });

  it("stays what it was when no folder is picked", async () => {
    const { cekirdek, klasorSec } = ac(BOTLU, null);
    await userEvent.click(await dugme("Codex"));
    await waitFor(() => expect(klasorSec).toHaveBeenCalled());
    expect(cekirdek.degisenler).toEqual([]);
  });
});

it("says why nothing comes in", async () => {
  ac({ ...BOTLU, on: true, trouble: "heard_elsewhere" });
  expect((await screen.findByRole("status")).textContent).toContain(m.aksaklik.heard_elsewhere);
});

it("names in the chat who wrote from there, and nobody above the user's own words", () => {
  const olay = (seq: number, govde: object) =>
    ({ seq, session_id: "s", at_ms: 0, ...govde }) as unknown as Event;
  const { ogeler } = sohbetDurumu(
    [
      olay(1, { type: "written_by_bridge", writer_id: "k", name: "Ayşe", is_held: true }),
      olay(2, { type: "user_message", text: "telefondan" }),
      olay(3, { type: "user_message", text: "bilgisayardan" }),
    ],
    "claude",
  );
  render(<Akis ogeler={ogeler} />);

  expect(screen.getAllByText(/^Telegram · /).map((oge) => oge.textContent)).toEqual([
    "Telegram · Ayşe",
  ]);
});

describe("the texts", () => {
  it("are in every language and name the bot", () => {
    for (const [dil, metin] of Object.entries(ceviriler)) {
      expect(metin.kodNasil("ornek_bot"), dil).toContain("@ornek_bot");
      expect(metin.botNasil, dil).toContain("@BotFather");
      expect(metin.denetimKisi(3), dil).toContain("3");
    }
  });
});
