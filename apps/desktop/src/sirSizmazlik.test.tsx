import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import type { Event } from "./protokol/uretilen/Event";
import type { Request } from "./protokol/uretilen/Request";
import type { ResponseBody } from "./protokol/uretilen/ResponseBody";
import { CanliUygulama, type Cekirdek } from "./uygulama/CanliUygulama";

/*
 * A value the user gives for a command goes to the core and nowhere else:
 * not into the chat state, the page, the console or an error shown.
 */

const DEGER = "test-degeri-sizmamali";

// Every chat state the window builds, written out.
const durumlar = vi.hoisted(() => [] as string[]);

vi.mock("./durum/sohbet", async (asil) => {
  const modul = await asil<typeof import("./durum/sohbet")>();
  return {
    ...modul,
    sohbetDurumu: (olaylar: Parameters<typeof modul.sohbetDurumu>[0]) => {
      const durum = modul.sohbetDurumu(olaylar);
      durumlar.push(JSON.stringify(durum));
      return durum;
    },
  };
});

class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  cevapHatasi: Error | null = null;
  #dinleyici: ((olay: Event) => void) | null = null;
  #seq = 0;

  baslat = async () => {};

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: [] };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [{ agent: "claude", state: { status: "ready" }, version: null }],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "start_session":
        return { type: "session_started", session_id: "s-1" };
      case "answer_secret":
        if (this.cevapHatasi) {
          throw this.cevapHatasi;
        }
        return { type: "accepted" };
      default:
        return { type: "accepted" };
    }
  };

  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyici = dinleyici;
    return () => {
      this.#dinleyici = null;
    };
  }

  olaylariTamamla = async () => {};

  yayinla(...govdeler: Record<string, unknown>[]): void {
    act(() => {
      for (const govde of govdeler) {
        this.#seq += 1;
        this.#dinleyici?.({ seq: this.#seq, session_id: "s-1", at_ms: 0, ...govde } as Event);
      }
    });
  }
}

const KONSOL = ["log", "info", "warn", "error", "debug"] as const;
let konsol: MockInstance[] = [];
let cekirdek: SahteCekirdek;

beforeEach(() => {
  durumlar.length = 0;
  konsol = KONSOL.map((yontem) => vi.spyOn(console, yontem).mockImplementation(() => {}));
  cekirdek = new SahteCekirdek();
});

afterEach(() => {
  for (const casus of konsol) {
    casus.mockRestore();
  }
});

const kart = () => within(screen.getByRole("form", { name: "Claude bir değer istiyor" }));

async function degeriVer(): Promise<void> {
  render(
    <CanliUygulama
      cekirdek={cekirdek}
      kabuk={{
        cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
        klasorSec: async () => "C:/kod/odyssey",
        disaridaAc: async () => {},
        acilistaBaslat: async () => false,
        acilistaBaslatAyarla: async () => {},
        discordDurumu: async () => {},
        girisTerminaliAc: async () => {},
        pencereDurumu: async () => ({ kendiCercevesi: true, kaplamis: false }),
        pencereyiKucult: async () => {},
        pencereyiKapla: async () => {},
        pencereyiKapat: async () => {},
      }}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));
  await userEvent.type(await screen.findByRole("textbox", { name: "Mesaj" }), "e2e");
  await userEvent.keyboard("{Control>}{Enter}{/Control}");
  await waitFor(() =>
    expect(cekirdek.istekler.some((istek) => istek.method === "start_session")).toBe(true),
  );
  cekirdek.yayinla(
    { type: "user_message", text: "e2e" },
    {
      type: "secret_requested",
      request_id: "sr-1",
      fingerprint: "f1",
      command: "npm run e2e",
      names: ["ODYSSEY_E2E_TOKEN"],
    },
  );
  await userEvent.type(await kart().findByLabelText("ODYSSEY_E2E_TOKEN"), DEGER);
  await userEvent.click(kart().getByRole("button", { name: "Değeri ver" }));
  await waitFor(() =>
    expect(cekirdek.istekler.filter((istek) => istek.method === "answer_secret")).toHaveLength(1),
  );
}

function sizintilar(): string[] {
  const yerler: string[] = [];
  if (document.documentElement.outerHTML.includes(DEGER)) {
    yerler.push("page");
  }
  for (const alan of document.querySelectorAll("input, textarea")) {
    if ((alan as HTMLInputElement).value.includes(DEGER)) {
      yerler.push(`field ${alan.getAttribute("aria-label") ?? alan.id}`);
    }
  }
  if (durumlar.some((durum) => durum.includes(DEGER))) {
    yerler.push("chat state");
  }
  konsol.forEach((casus, sira) => {
    const yazilan = casus.mock.calls.flat().map((arguman) => {
      if (arguman instanceof Error) {
        return `${arguman.message} ${arguman.stack ?? ""}`;
      }
      return typeof arguman === "string" ? arguman : JSON.stringify(arguman);
    });
    if (yazilan.some((metin) => metin?.includes(DEGER))) {
      yerler.push(`console.${KONSOL[sira]}`);
    }
  });
  return yerler;
}

describe("a value given for a command", () => {
  it("reaches the core", async () => {
    await degeriVer();

    expect(cekirdek.istekler.find((istek) => istek.method === "answer_secret")).toEqual({
      method: "answer_secret",
      params: { request_id: "sr-1", fingerprint: "f1", values: { ODYSSEY_E2E_TOKEN: DEGER } },
    });
    expect(durumlar.length).toBeGreaterThan(0);
  });

  it("is in no page, field, chat state or console once sent", async () => {
    await degeriVer();

    expect(sizintilar()).toEqual([]);
  });

  it("stays out of them after the core settles the request", async () => {
    await degeriVer();

    cekirdek.yayinla({
      type: "secret_resolved",
      request_id: "sr-1",
      given: true,
      source: "desktop",
    });

    expect(kart().getByText("verildi")).toBeTruthy();
    expect(sizintilar()).toEqual([]);
  });

  it("stays out of them when the answer fails, even if the error carries it", async () => {
    cekirdek.cevapHatasi = new Error(`the core refused ${DEGER}`);

    await degeriVer();
    await waitFor(() =>
      expect(kart().getByLabelText("ODYSSEY_E2E_TOKEN")).toHaveProperty("disabled", false),
    );

    expect(konsol[KONSOL.indexOf("error")]?.mock.calls.length).toBeGreaterThan(0);
    expect(sizintilar()).toEqual([]);
  });
});
