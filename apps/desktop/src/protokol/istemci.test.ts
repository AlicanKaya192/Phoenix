import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BaglantiKoptu,
  IstekHatasi,
  Istemci,
  type SoketAc,
  type SoketBaglantisi,
  type SoketOlaylari,
} from "./istemci";
import type { Event } from "./uretilen/Event";
import type { RequestEnvelope } from "./uretilen/RequestEnvelope";
import type { ServerMessage } from "./uretilen/ServerMessage";

const PORT = 4321;
const TOKEN = "t0ken";

/** A socket the test drives by hand. */
class SahteSoket implements SoketBaglantisi {
  readonly giden: RequestEnvelope[] = [];
  kapatildi = false;

  constructor(
    readonly adres: string,
    readonly protokoller: string[],
    private readonly olaylar: SoketOlaylari,
  ) {}

  gonder(veri: string): void {
    this.giden.push(JSON.parse(veri) as RequestEnvelope);
  }

  kapat(): void {
    this.kapatildi = true;
  }

  ac(): void {
    this.olaylar.acildi();
  }

  ilet(mesaj: ServerMessage | Record<string, unknown>): void {
    this.olaylar.mesaj(JSON.stringify(mesaj));
  }

  kop(): void {
    this.olaylar.kapandi();
  }

  sonIstek(): RequestEnvelope {
    const son = this.giden.at(-1);
    if (!son) {
      throw new Error("nothing was sent");
    }
    return son;
  }

  /** Answers the hello the client sends first. */
  merhabaDe(): void {
    this.ilet({
      kind: "response",
      id: this.sonIstek().id,
      result: { type: "hello", protocol_version: 2 },
      error: null,
    });
  }
}

function olay(seq: number, ek: Record<string, unknown> = {}): Event {
  return {
    seq,
    session_id: "s-1",
    at_ms: 1000 + seq,
    type: "assistant_text",
    text: `metin ${seq}`,
    ...ek,
  } as Event;
}

let soketler: SahteSoket[];
const soketAc: SoketAc = (adres, protokoller, olaylar) => {
  const soket = new SahteSoket(adres, protokoller, olaylar);
  soketler.push(soket);
  return soket;
};

function sonSoket(): SahteSoket {
  const soket = soketler.at(-1);
  if (!soket) {
    throw new Error("no socket was opened");
  }
  return soket;
}

async function bagliIstemci(): Promise<Istemci> {
  const istemci = new Istemci(async () => ({ port: PORT, token: TOKEN }), soketAc);
  const hazir = istemci.baslat();
  await vi.advanceTimersByTimeAsync(0);
  sonSoket().ac();
  sonSoket().merhabaDe();
  await hazir;
  return istemci;
}

beforeEach(() => {
  soketler = [];
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Istemci", () => {
  it("connects to the loopback port with the protocol and token, then says hello", async () => {
    await bagliIstemci();

    const soket = sonSoket();
    expect(soket.adres).toBe(`ws://127.0.0.1:${PORT}/`);
    expect(soket.protokoller).toEqual(["phoenix.v1", TOKEN]);
    expect(soket.giden[0]).toMatchObject({ method: "hello", params: { protocol_version: 2 } });
  });

  it("matches each answer to its request by id", async () => {
    const istemci = await bagliIstemci();
    const soket = sonSoket();

    const liste = istemci.istek({ method: "list_sessions" });
    const durdur = istemci.istek({ method: "stop_session", params: { session_id: "s-1" } });
    await vi.advanceTimersByTimeAsync(0);
    const [listeIstegi, durdurIstegi] = soket.giden.slice(-2);
    soket.ilet({
      kind: "response",
      id: durdurIstegi?.id ?? 0,
      result: { type: "accepted" },
      error: null,
    });
    soket.ilet({
      kind: "response",
      id: listeIstegi?.id ?? 0,
      result: { type: "sessions", sessions: [] },
      error: null,
    });

    await expect(liste).resolves.toEqual({ type: "sessions", sessions: [] });
    await expect(durdur).resolves.toEqual({ type: "accepted" });
    expect(listeIstegi?.id).not.toBe(durdurIstegi?.id);
  });

  it("turns an error answer into an exception that carries the code and agent state", async () => {
    const istemci = await bagliIstemci();
    const soket = sonSoket();

    const baslat = istemci.istek({
      method: "start_session",
      params: { cwd: "C:/p", prompt: "x", agent: "claude", model: null, definition_id: null },
    });
    await vi.advanceTimersByTimeAsync(0);
    soket.ilet({
      kind: "response",
      id: soket.sonIstek().id,
      result: null,
      error: {
        code: "agent_not_ready",
        message: "the agent cannot start",
        agent_state: { status: "login_required" },
      },
    });

    const hata = await baslat.catch((neden: unknown) => neden);
    expect(hata).toBeInstanceOf(IstekHatasi);
    expect(hata).toMatchObject({
      kod: "agent_not_ready",
      ajanDurumu: { status: "login_required" },
    });
  });

  it("skips an unknown event type and still delivers the next one", async () => {
    const istemci = await bagliIstemci();
    const alinan: Event[] = [];
    istemci.olaylariDinle((gelen) => alinan.push(gelen));

    const soket = sonSoket();
    soket.ilet({ kind: "event", event: olay(1) });
    soket.ilet({ kind: "event", event: { seq: 2, session_id: "s-1", at_ms: 1, type: "hologram" } });
    soket.ilet({ kind: "event", event: olay(3) });

    expect(alinan.map((gelen) => gelen.seq)).toEqual([1, 3]);
    expect(soket.giden.filter((istek) => istek.method === "replay_events")).toEqual([]);
  });

  it("reconnects after the connection drops and replays each session from the last seen event", async () => {
    const istemci = await bagliIstemci();
    const alinan: number[] = [];
    istemci.olaylariDinle((gelen) => alinan.push(gelen.seq));
    sonSoket().ilet({ kind: "event", event: olay(1) });
    sonSoket().ilet({ kind: "event", event: olay(2) });

    sonSoket().kop();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(soketler).toHaveLength(2);
    const yeni = sonSoket();
    yeni.ac();
    yeni.merhabaDe();
    await vi.advanceTimersByTimeAsync(0);

    const tekrar = yeni.sonIstek();
    expect(tekrar).toMatchObject({
      method: "replay_events",
      params: { session_id: "s-1", after_seq: 2 },
    });
    yeni.ilet({
      kind: "response",
      id: tekrar.id,
      result: { type: "events", events: [olay(2), olay(3), olay(4)] },
      error: null,
    });
    await vi.advanceTimersByTimeAsync(0);

    expect(alinan).toEqual([1, 2, 3, 4]);
  });

  it("asks for the missing events when a live event skips ahead", async () => {
    const istemci = await bagliIstemci();
    const alinan: number[] = [];
    istemci.olaylariDinle((gelen) => alinan.push(gelen.seq));
    const soket = sonSoket();
    soket.ilet({ kind: "event", event: olay(1) });

    soket.ilet({ kind: "event", event: olay(4) });
    await vi.advanceTimersByTimeAsync(0);

    expect(soket.sonIstek()).toMatchObject({
      method: "replay_events",
      params: { session_id: "s-1", after_seq: 1 },
    });
    soket.ilet({
      kind: "response",
      id: soket.sonIstek().id,
      result: { type: "events", events: [olay(2), olay(3), olay(4)] },
      error: null,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(alinan).toEqual([1, 2, 3, 4]);
  });

  it("passes on an event that is in no record without losing count of those that are", async () => {
    const istemci = await bagliIstemci();
    const alinan: number[] = [];
    istemci.olaylariDinle((gelen) => alinan.push(gelen.seq));
    const soket = sonSoket();
    const yaziliyor = olay(0, { type: "assistant_typing" });

    for (const gelen of [yaziliyor, olay(1), yaziliyor, yaziliyor, olay(2)]) {
      soket.ilet({ kind: "event", event: gelen });
    }
    await vi.advanceTimersByTimeAsync(0);

    expect(alinan).toEqual([0, 1, 0, 0, 2]);
    expect(soket.giden.filter((istek) => istek.method === "replay_events")).toEqual([]);
  });

  it("fails the requests still waiting when the connection drops", async () => {
    const istemci = await bagliIstemci();

    const bekleyen = istemci.istek({ method: "list_sessions" });
    await vi.advanceTimersByTimeAsync(0);
    sonSoket().kop();

    await expect(bekleyen).rejects.toBeInstanceOf(BaglantiKoptu);
  });

  it("is ready once a later attempt succeeds when the first one drops before hello", async () => {
    const istemci = new Istemci(async () => ({ port: PORT, token: TOKEN }), soketAc);
    let hazir = false;
    void istemci.baslat().then(() => {
      hazir = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    sonSoket().kop();

    await vi.advanceTimersByTimeAsync(5_000);
    sonSoket().ac();
    sonSoket().merhabaDe();
    await vi.advanceTimersByTimeAsync(0);

    expect(hazir).toBe(true);
  });

  it("gives up when the core speaks another protocol version", async () => {
    const istemci = new Istemci(async () => ({ port: PORT, token: TOKEN }), soketAc);
    const hazir = istemci.baslat();
    await vi.advanceTimersByTimeAsync(0);
    const soket = sonSoket();
    soket.ac();
    soket.ilet({
      kind: "response",
      id: soket.sonIstek().id,
      result: null,
      error: { code: "unsupported_protocol", message: "different versions", agent_state: null },
    });

    await expect(hazir).rejects.toMatchObject({ kod: "unsupported_protocol" });
    expect(soket.kapatildi).toBe(true);
  });

  it("opens one connection however often it is started", async () => {
    const istemci = await bagliIstemci();

    await istemci.baslat();
    await vi.advanceTimersByTimeAsync(0);

    expect(soketler).toHaveLength(1);
  });

  it("stops reconnecting once closed", async () => {
    const istemci = await bagliIstemci();

    istemci.kapat();
    sonSoket().kop();
    await vi.advanceTimersByTimeAsync(60_000);

    expect(soketler).toHaveLength(1);
    expect(soketler[0]?.kapatildi).toBe(true);
  });
});
