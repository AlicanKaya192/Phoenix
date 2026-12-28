import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ceviriler } from "../eklenti/metinler";
import { ORNEK_EKLENTILER } from "../eklenti/ornekEklentiler";
import { IstekHatasi } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { Plugin } from "../protokol/uretilen/Plugin";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 26, 20, 0);
const PROJE = "C:/kod/odyssey";
const m = ceviriler.tr.ajan;

/** A core with one plugin that brings an agent, on or off. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  acik = true;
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
        return { type: "sessions", sessions: [] };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [
            { agent: "claude", state: { status: "ready" }, version: null },
            ...(this.acik
              ? [{ agent: "plugin" as const, state: { status: "ready" as const }, version: null }]
              : []),
          ],
        };
      case "list_models":
        return {
          type: "models",
          models:
            istek.params.agent === "plugin"
              ? [{ id: "ornek-ajan", name: "Örnek ajan", description: "", is_default: false }]
              : [],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "project_changes":
        return { type: "project_changes", changes: null };
      case "get_agent_limits":
        return { type: "agent_limits", limits: { max_running_turns: 4 }, paused: false };
      case "plugins": {
        const { request } = istek.params;
        if (request.kind === "switch_on" || request.kind === "switch_off") {
          this.acik = request.kind === "switch_on";
        }
        const eklenti = { ...ORNEK_EKLENTILER[1], enabled: this.acik } as Plugin;
        return { type: "plugins", reply: { kind: "plugins", plugins: [eklenti] } };
      }
      case "start_session":
      case "send_message":
        if (!this.acik) {
          throw new IstekHatasi({
            code: "plugin_agent_unavailable",
            message: "no plugin that is on brings this agent",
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
const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const secici = () => screen.findByRole("button", { name: /^Ajan ve model: / });
const menu = async () => {
  await userEvent.click(await secici());
  return within(await screen.findByRole("dialog"));
};

describe("CanliUygulama: the agent a plugin brings", () => {
  it("is offered beside the others and starts as the plugin it came with", async () => {
    ac();
    await userEvent.click(await screen.findByRole("button", { name: "Klasör seç" }));
    const secenekler = await menu();
    await userEvent.click(secenekler.getByRole("button", { name: new RegExp(m.urun) }));
    const ornek = await secenekler.findByRole("button", { name: /Örnek ajan/ });
    expect(
      within(secenekler.getByRole("group", { name: m.urun })).queryByText("Varsayılan model"),
    ).toBeNull();
    await userEvent.click(ornek);
    await waitFor(async () => expect((await secici()).textContent).toContain("Örnek ajan"));
    await userEvent.keyboard("{Escape}");
    await userEvent.type(kutu(), "merhaba{Enter}");

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
      params: { agent: "plugin", model: "ornek-ajan", prompt: "merhaba" },
    });
  });

  it("is there as soon as the user comes back from switching its plugin on", async () => {
    cekirdek.acik = false;
    ac();
    await secici();
    await userEvent.click(screen.getByRole("button", { name: "Ayarlar" }));
    await userEvent.click(await screen.findByRole("button", { name: "Eklentiler" }));
    const ad = ORNEK_EKLENTILER[1]?.about.name;
    await userEvent.click(await screen.findByRole("switch", { name: ad }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Aç" }));
    await waitFor(() => expect(cekirdek.acik).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));
    const secenekler = await menu();

    expect(await secenekler.findByRole("button", { name: new RegExp(m.urun) })).toBeTruthy();
  });

  it("is not there while no plugin that is on brings one", async () => {
    cekirdek.acik = false;
    ac();
    const secenekler = await menu();

    expect(secenekler.getByRole("group", { name: "Claude Code" })).toBeTruthy();
    expect(secenekler.queryByRole("button", { name: new RegExp(m.urun) })).toBeNull();
  });
});
