import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutingHeld } from "../protokol/uretilen/RoutingHeld";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { EkranOlaylari } from "../terminal/ekran";
import { CanliUygulama, type Cekirdek } from "../uygulama/CanliUygulama";
import type { Kabuk } from "../uygulama/kabuk";
import { kutuyuKoy, sec } from "./secimTesti";

const SIMDI = new Date(2026, 11, 25, 10, 0);
const PROJE = "C:/kod/odyssey";

/** The core with two chats; it records every request. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  oturumlar: SessionSummary[] = [];
  kayitlar: Record<string, Event[]> = {};
  gecmis: AgentHistoryEntry[] = [];
  dokum: EventKind[] = [];
  tutulan: RoutingHeld | null = null;
  #dinleyici: ((olay: Event) => void) | null = null;
  readonly #verilenler = new Set<Event>();

  baslat = async () => {};

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [{ agent: "claude", state: { status: "ready" }, version: null }],
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: this.gecmis };
      case "read_agent_history":
        return { type: "agent_transcript", events: this.dokum };
      case "start_session":
        return { type: "session_started", session_id: "s-yeni" };
      case "hide_secrets":
        return {
          type: "secrets_hidden",
          text: istek.params.text.replace("sk-1", "••••••••"),
          count: 1,
        };
      case "send_message":
        return this.tutulan ? { type: "routing_held", held: this.tutulan } : { type: "accepted" };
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

  olaylariTamamla = async (oturum: string) => {
    for (const olay of this.kayitlar[oturum] ?? []) {
      if (!this.#verilenler.has(olay)) {
        this.#verilenler.add(olay);
        this.#dinleyici?.(olay);
      }
    }
  };

  yayinla(olay: Event): void {
    act(() => this.#dinleyici?.(olay));
  }

  gonderilen<Y extends Request["method"]>(yontem: Y): Extract<Request, { method: Y }>[] {
    return this.istekler.filter(
      (istek): istek is Extract<Request, { method: Y }> => istek.method === yontem,
    );
  }
}

const kabuk: Kabuk = {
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

/** What is marked in the terminal the page drew last. */
let isaretle: EkranOlaylari["secildi"] = () => {};
vi.mock("../terminal/ekran", () => ({
  ekranAc: (_ad: string, olaylar: EkranOlaylari) => {
    isaretle = olaylar.secildi;
    return {
      yerlestir: () => {},
      sigdir: () => ({ columns: 80, rows: 24 }),
      goster: () => {},
      secimiBirak: () => olaylar.secildi(""),
      odaklan: () => {},
      kapat: () => {},
    };
  },
}));

let seq = 0;
function olay(oturum: string, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: SIMDI.getTime(), ...govde } as Event;
}

const oturum = (kimlik: string, title: string, dakikaOnce: number): SessionSummary => ({
  session_id: kimlik,
  title,
  cwd: PROJE,
  agent: "claude",
  started_at_ms: SIMDI.getTime() - dakikaOnce * 60_000,
  last_event_at_ms: SIMDI.getTime() - dakikaOnce * 60_000,
  running: true,
});

const kayit = (kimlik: string, soru: string, cevap: string) => [
  olay(kimlik, { type: "session_started", agent: "claude", model: "opus", cwd: PROJE }),
  olay(kimlik, { type: "user_message", text: soru }),
  olay(kimlik, { type: "assistant_text", text: cevap }),
];
const turBitti = (kimlik: string) =>
  olay(kimlik, {
    type: "turn_completed",
    usage: { input_tokens: 1, output_tokens: 1, cache_read_tokens: 0, cache_write_tokens: 0 },
  });

let cekirdek: SahteCekirdek;

beforeEach(() => {
  localStorage.clear();
  window.innerWidth = 1440;
  kutuyuKoy({ left: 40, top: 300, bottom: 320 });
  cekirdek = new SahteCekirdek();
  cekirdek.oturumlar = [oturum("s-1", "Testler", 1), oturum("s-2", "Rapor", 2)];
  cekirdek.kayitlar = {
    "s-1": [...kayit("s-1", "Durum ne?", "Birinci sohbetin cevabı"), turBitti("s-1")],
    "s-2": [...kayit("s-2", "Rapor nerede?", "İkinci sohbetin cevabı"), turBitti("s-2")],
  };
});

const kenar = () => within(screen.getByRole("complementary"));
const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const alintilar = () =>
  within(screen.queryByRole("list", { name: "Alıntılar" }) ?? document.createElement("ul"))
    .queryAllByRole("listitem")
    .map((satir) => satir.textContent);

async function sohbetiAc(baslik: string, cevap: string) {
  await userEvent.click(await kenar().findByText(baslik));
  await screen.findByText(cevap);
}

async function ac() {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await sohbetiAc("Testler", "Birinci sohbetin cevabı");
}

async function cubuktan(yazi: string, dugme: string) {
  sec(yazi);
  await userEvent.click(screen.getByRole("button", { name: dugme }));
}

describe("quoting in a chat", () => {
  it("puts the words over the composer, takes the focus there and sends them with the message", async () => {
    await ac();
    await cubuktan("Birinci sohbetin", "Alıntıla");
    expect(alintilar()).toEqual(["Birinci sohbetin"]);
    expect(document.activeElement).toBe(kutu());
    await cubuktan("Durum ne?", "Alıntıla");
    expect(alintilar()).toEqual(["Birinci sohbetin", "Durum ne?"]);

    await userEvent.type(kutu(), "neden?{Enter}");

    const metin = "> Birinci sohbetin\n\n> Durum ne?\n\nneden?";
    expect(cekirdek.gonderilen("send_message")).toMatchObject([
      { params: { session_id: "s-1", text: metin } },
    ]);
    await waitFor(() => expect(alintilar()).toEqual([]));

    cekirdek.yayinla(olay("s-1", { type: "user_message", text: metin }));
    expect(screen.getByText("neden?").textContent).toBe("Birinci sohbetinDurum ne?neden?");
  });

  it("sends no message of quotes alone", async () => {
    await ac();
    await cubuktan("Durum ne?", "Alıntıla");
    await userEvent.type(kutu(), "{Enter}");
    expect(cekirdek.gonderilen("send_message")).toEqual([]);
    expect(alintilar()).toEqual(["Durum ne?"]);
  });

  it("lets a quote go again", async () => {
    await ac();
    await cubuktan("Durum ne?", "Alıntıla");
    await userEvent.click(screen.getByRole("button", { name: "Alıntıyı kaldır: Durum ne?" }));
    expect(alintilar()).toEqual([]);
    expect(document.activeElement).toBe(kutu());
  });

  it("keeps the quotes with the chat they are in", async () => {
    await ac();
    await cubuktan("Durum ne?", "Alıntıla");
    await sohbetiAc("Rapor", "İkinci sohbetin cevabı");
    expect(alintilar()).toEqual([]);
    await sohbetiAc("Testler", "Birinci sohbetin cevabı");
    expect(alintilar()).toEqual(["Durum ne?"]);
  });

  it.each([
    ["Kuyruğa al", "queue"],
    ["Araya sok", "interject"],
  ])("goes with a message sent while a turn runs: %s", async (dugme, delivery) => {
    cekirdek.kayitlar["s-1"]?.pop();
    await ac();
    await cubuktan("Durum ne?", "Alıntıla");
    await userEvent.click(screen.getByRole("button", { name: /^Gönderim biçimi/ }));
    await userEvent.click(screen.getByRole("option", { name: dugme }));
    await userEvent.type(kutu(), "neden?{Enter}");
    expect(cekirdek.gonderilen("send_message")).toMatchObject([
      { params: { text: "> Durum ne?\n\nneden?", delivery } },
    ]);
  });

  it("goes with a message a rule held back, once it is answered", async () => {
    cekirdek.tutulan = {
      why: "asks",
      question: {
        fingerprint: "iz-1",
        rule: { id: "k3", number: 3, name: "Birden çok modül" },
        from: { agent: "claude", model: "claude-sonnet-5-5", tier: "medium" },
        to: { tier: "heavy", agent: "claude", model: "claude-opus-5-5" },
      },
    };
    await ac();
    await cubuktan("Durum ne?", "Alıntıla");
    await userEvent.type(kutu(), "neden?{Enter}");
    expect(alintilar()).toEqual(["Durum ne?"]);
    cekirdek.tutulan = null;

    await userEvent.click(await screen.findByRole("button", { name: /Evet, bu iş için/ }));

    expect(cekirdek.gonderilen("send_message").at(-1)).toMatchObject({
      params: { text: "> Durum ne?\n\nneden?", routing: { answer: { accept: true } } },
    });
    await waitFor(() => expect(alintilar()).toEqual([]));
  });
});

describe("asking in a side chat", () => {
  it("opens one under the chat with the quote in it, and sends nothing by itself", async () => {
    await ac();
    await cubuktan("Birinci sohbetin", "Yan sohbette sor");

    expect(screen.getByText("Alt sohbet: “Testler” altında açılacak")).toBeTruthy();
    expect(alintilar()).toEqual(["Birinci sohbetin"]);
    expect(document.activeElement).toBe(kutu());
    expect(cekirdek.gonderilen("start_session")).toEqual([]);

    await userEvent.type(kutu(), "bu ne?{Enter}");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
      params: {
        cwd: PROJE,
        prompt: "> Birinci sohbetin\n\nbu ne?",
        choices: { under: "s-1" },
      },
    });
  });

  it("leaves nothing of it in a new chat of its own", async () => {
    await ac();
    await cubuktan("Birinci sohbetin", "Yan sohbette sor");
    await userEvent.click(kenar().getByRole("button", { name: /^Yeni/ }));
    expect(alintilar()).toEqual([]);
  });
});

it("offers nothing in a chat of the program's own, which is only read", async () => {
  cekirdek.oturumlar = [];
  cekirdek.gecmis = [
    {
      agent: "claude",
      agent_session_id: "c-1",
      title: "Terminaldeki",
      cwd: PROJE,
      last_active_ms: SIMDI.getTime(),
      in_list: true,
      taken_over: false,
    } as AgentHistoryEntry,
  ];
  cekirdek.dokum = [{ type: "assistant_text", text: "Terminalde yazılan" } as EventKind];
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await sohbetiAc("Terminaldeki", "Terminalde yazılan");

  sec("Terminalde yazılan");

  expect(screen.queryByRole("toolbar", { name: "Seçilen yazı" })).toBeNull();
});

it("calls a chat that began with a quote by the user's words", async () => {
  cekirdek.oturumlar.push(oturum("s-3", "> uzun bir alıntı\n\nbu ne?", 3));
  await ac();
  expect(kenar().getByText("bu ne?")).toBeTruthy();
});

it("quotes into the chat of the pane the words are in", async () => {
  await ac();
  await userEvent.click(screen.getByRole("button", { name: "2 bölme" }));
  await userEvent.click(await kenar().findByText("Rapor"));
  await screen.findByText("İkinci sohbetin cevabı");
  await cubuktan("Durum ne?", "Alıntıla");
  expect(alintilar()).toEqual(["Durum ne?"]);
  await userEvent.type(kutu(), "neden?{Enter}");
  expect(cekirdek.gonderilen("send_message")).toMatchObject([
    { params: { session_id: "s-1", text: "> Durum ne?\n\nneden?" } },
  ]);
});

describe("quoting from the user's terminal", () => {
  const terminalAc = vi.fn(async () => ({ id: 1, shell: "PowerShell" }));
  const terminal = {
    ac: terminalAc,
    yaz: async () => {},
    boyutla: async () => {},
    cizildi: async () => {},
    calisanlar: async () => [],
    kapat: async () => {},
  };

  it("hides the secrets first, and leaves sending to the user", async () => {
    render(
      <CanliUygulama cekirdek={cekirdek} kabuk={{ ...kabuk, terminal }} simdi={() => SIMDI} />,
    );
    await sohbetiAc("Testler", "Birinci sohbetin cevabı");
    await userEvent.click(screen.getByRole("button", { name: "Terminal" }));
    await screen.findByRole("button", { name: "PowerShell · odyssey" });
    expect(terminalAc.mock.calls[0]?.slice(0, 1)).toEqual([PROJE]);

    act(() => isaretle("FAILED\nTOKEN=sk-1"));
    expect(cekirdek.gonderilen("hide_secrets")).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Mesaja ekle" }));

    await waitFor(() => expect(alintilar()).toEqual(["FAILED\nTOKEN=••••••••"]));
    expect(document.activeElement).toBe(kutu());
    expect(cekirdek.gonderilen("send_message")).toEqual([]);
    // Nothing the core is told holds what was hidden, but for the question itself.
    const oteki = cekirdek.istekler.filter((istek) => istek.method !== "hide_secrets");
    expect(JSON.stringify(oteki)).not.toContain("sk-1");

    await userEvent.type(kutu(), "neden?{Enter}");
    expect(cekirdek.gonderilen("send_message")).toMatchObject([
      { params: { text: "> FAILED\n> TOKEN=••••••••\n\nneden?" } },
    ]);
  });

  it("is not offered where the shell opens no terminal", async () => {
    await ac();
    expect(screen.queryByRole("button", { name: "Terminal" })).toBeNull();
  });
});
