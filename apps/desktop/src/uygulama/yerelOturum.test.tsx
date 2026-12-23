import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { Event } from "../protokol/uretilen/Event";
import type { LocalModel } from "../protokol/uretilen/LocalModel";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 22, 10, 0);
const PROJE = "C:/kod/odyssey";
const QWEN: LocalModel = {
  id: "ollama/qwen3-coder:30b",
  server: "ollama",
  address: "127.0.0.1:11434",
  name: "qwen3-coder:30b",
  size_bytes: 18e9,
  parameters: null,
  quantization: null,
  enabled: false,
};

/** The core as it treats local models: off until asked, and each model off until switched on. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  ajanDurumu: AgentState = { status: "login_required" };
  bul = false;
  acik = false;
  oturumlar: SessionSummary[] = [];
  /** The search takes as long as this does; the agents answer at once. */
  aramaBekler: Promise<void> = Promise.resolve();
  #dinleyici: (olay: Event) => void = () => {};

  baslat = async () => {};
  olaylariTamamla = async () => {};
  olaylariDinle = (dinleyici: (olay: Event) => void) => {
    this.#dinleyici = dinleyici;
    return () => {};
  };

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [{ agent: "claude", state: this.ajanDurumu, version: null }],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "project_changes":
        return { type: "project_changes", changes: null };
      case "get_agent_limits":
        return { type: "agent_limits", limits: { max_running_turns: 4 }, paused: false };
      case "find_local_models":
        await this.aramaBekler;
        return {
          type: "local_models",
          local: {
            find: this.bul,
            models: this.bul ? [{ ...QWEN, enabled: this.acik }] : [],
            locked_by_policy: false,
          },
        };
      case "set_local_model_finding":
        this.bul = istek.params.find;
        return { type: "accepted" };
      case "set_local_model_enabled":
        this.acik = istek.params.enabled;
        return { type: "accepted" };
      case "start_session":
      case "send_message":
        if (!this.acik) {
          throw new IstekHatasi({
            code: "local_model_unavailable",
            message: "the model is not switched on",
            agent_state: null,
          });
        }
        return istek.method === "start_session"
          ? { type: "session_started", session_id: "s-1" }
          : { type: "accepted" };
      default:
        return { type: "accepted" };
    }
  };

  yayinla(seq: number, govde: Record<string, unknown>): void {
    const olay = { seq, session_id: "s-1", at_ms: SIMDI.getTime(), ...govde } as Event;
    act(() => this.#dinleyici(olay));
  }

  gonderilen(yontem: Request["method"]): Request[] {
    return this.istekler.filter((istek) => istek.method === yontem);
  }
}

const KABUK: Kabuk = {
  cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
  klasorSec: async () => PROJE,
  disaridaAc: async () => {},
  acilistaBaslat: async () => false,
  acilistaBaslatAyarla: async () => {},
  girisTerminaliAc: async () => {},
  discordDurumu: async () => {},
  pencereDurumu: async () => ({ kendiCercevesi: true, kaplamis: false }),
  pencereyiKucult: async () => {},
  pencereyiKapla: async () => {},
  pencereyiKapat: async () => {},
};

let cekirdek: SahteCekirdek;

beforeEach(() => {
  localStorage.clear();
  cekirdek = new SahteCekirdek();
});

const ac = () => render(<CanliUygulama cekirdek={cekirdek} kabuk={KABUK} simdi={() => SIMDI} />);
const kart = () => screen.findByRole("article", { name: "Yerel modeller" });
const kenar = () => within(screen.getByRole("complementary"));
const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const kartDugmesi = async (ad: string) =>
  within(await kart()).findByRole("button", { name: `Yerel modeller: ${ad}` });

async function projeSec(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));
  await waitFor(() => expect(kenar().getByText("odyssey")).toBeTruthy());
}

async function yaz(metin: string): Promise<void> {
  await userEvent.type(kutu(), metin);
  await userEvent.keyboard("{Enter}");
}

describe("CanliUygulama: a model on this computer", () => {
  it("is asked for, found, switched on and started, each by the user", async () => {
    ac();
    expect(within(await kart()).getByText("Kapalı")).toBeTruthy();
    expect(cekirdek.gonderilen("set_local_model_finding")).toEqual([]);

    await userEvent.click(await kartDugmesi("Yerel modelleri ara"));
    expect(cekirdek.gonderilen("set_local_model_finding")).toEqual([
      { method: "set_local_model_finding", params: { find: true } },
    ]);
    // Found, but still off: nothing can be written to it.
    const sec = await kartDugmesi("Model seç");
    expect(cekirdek.gonderilen("set_local_model_enabled")).toEqual([]);
    expect(kutu().disabled).toBe(true);

    await userEvent.click(sec);
    const anahtar = await screen.findByRole("switch", { name: "qwen3-coder:30b" });
    expect(anahtar.getAttribute("aria-checked")).toBe("false");
    await userEvent.click(anahtar);
    await waitFor(() => expect(cekirdek.acik).toBe(true));
    await waitFor(() =>
      expect(
        screen.getByRole("switch", { name: "qwen3-coder:30b" }).getAttribute("aria-checked"),
      ).toBe("true"),
    );
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

    await userEvent.click(await kartDugmesi("Yerel modelle başla"));
    await projeSec();
    expect(screen.getByRole("button", { name: /^Ajan ve model: / }).textContent).toBe(
      "qwen3-coder:30b",
    );
    expect(screen.getByText("odyssey · yalnızca sohbet, araç yok · Enter gönderir")).toBeTruthy();
    await yaz("merhaba");

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    // The address is nowhere in the request; the core knows it.
    expect(cekirdek.gonderilen("start_session")[0]).toEqual({
      method: "start_session",
      params: {
        cwd: PROJE,
        prompt: "merhaba",
        agent: "local",
        model: QWEN.id,
        definition_id: null,
      },
    });
  });

  it("does not take the place of an agent that is ready", async () => {
    cekirdek.ajanDurumu = { status: "ready" };
    cekirdek.bul = true;
    cekirdek.acik = true;
    ac();
    await screen.findByText("1 model açık");

    expect(screen.getByRole("button", { name: /^Ajan ve model: / }).textContent).toBe(
      "Claude · varsayılan model",
    );
  });

  it("is what a new session starts with when no agent can", async () => {
    cekirdek.bul = true;
    cekirdek.acik = true;
    let bitir = () => {};
    cekirdek.aramaBekler = new Promise((coz) => {
      bitir = coz;
    });
    ac();
    await kenar().findByText("Claude");
    // The agents have answered and the search has not: the cards would only flash by.
    expect(screen.queryByRole("article")).toBeNull();
    bitir();
    await screen.findByText("1 model açık");

    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.getByRole("button", { name: /^Ajan ve model: / }).textContent).toBe(
      "qwen3-coder:30b",
    );
    await projeSec();
    expect(kutu().disabled).toBe(false);
  });
});

describe("CanliUygulama: a session with a local model", () => {
  beforeEach(async () => {
    cekirdek.bul = true;
    cekirdek.acik = true;
    cekirdek.oturumlar = [
      {
        session_id: "s-1",
        title: "Deneme",
        cwd: PROJE,
        agent: "local",
        started_at_ms: SIMDI.getTime(),
        last_event_at_ms: SIMDI.getTime(),
        running: true,
      },
    ];
    ac();
    await userEvent.click(await kenar().findByRole("button", { name: /^Deneme/ }));
    cekirdek.yayinla(1, {
      type: "session_started",
      agent: "local",
      agent_session_id: null,
      model: QWEN.id,
      cli_version: null,
      cwd: PROJE,
    });
    cekirdek.yayinla(2, { type: "user_message", text: "merhaba" });
  });

  it("shows the reply as it is written, and once when it is whole", async () => {
    cekirdek.yayinla(0, { type: "assistant_typing", text: "Se" });
    expect(screen.getByText("Se")).toBeTruthy();
    cekirdek.yayinla(0, { type: "assistant_typing", text: "Selam" });
    expect(screen.queryByText("Se")).toBeNull();
    expect(screen.getByText("Selam")).toBeTruthy();

    cekirdek.yayinla(3, { type: "assistant_text", text: "Selam." });
    cekirdek.yayinla(4, { type: "turn_finished", is_error: false, context: null });

    expect(screen.queryByText("Selam")).toBeNull();
    expect(screen.getAllByText("Selam.")).toHaveLength(1);
  });

  it("keeps nothing of a reply whose turn ended without one", () => {
    cekirdek.yayinla(0, { type: "assistant_typing", text: "yarım" });
    cekirdek.yayinla(3, { type: "turn_finished", is_error: true, context: null });

    expect(screen.queryByText("yarım")).toBeNull();
  });

  it("says that a tool the model asked for was not run", () => {
    cekirdek.yayinla(3, { type: "local_reply_notice", notice: "tool_call_ignored" });

    expect(screen.getByRole("note").textContent).toMatch(/araç kullanamaz; çalıştırılmadı/);
  });

  it("keeps the message and says why when its model was switched off", async () => {
    cekirdek.yayinla(3, { type: "turn_finished", is_error: false, context: null });
    cekirdek.acik = false;
    await yaz("devam et");

    expect((await screen.findByRole("alert")).textContent).toMatch(/^Bu yerel model açık değil/);
    expect(kutu().value).toBe("devam et");

    cekirdek.acik = true;
    await userEvent.type(kutu(), "{Enter}");
    await waitFor(() => expect(kutu().value).toBe(""));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
