import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutingHeld } from "../protokol/uretilen/RoutingHeld";
import type { RoutingInput } from "../protokol/uretilen/RoutingInput";
import type { RoutingOutcome } from "../protokol/uretilen/RoutingOutcome";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "../uygulama/CanliUygulama";
import type { Kabuk } from "../uygulama/kabuk";
import { TutulanKarti } from "./YukseltmeKarti";

const SIMDI = new Date(2026, 11, 23, 10, 0);
const PROJE = "C:/kod/odyssey";
const OTURUM: SessionSummary = {
  session_id: "s-1",
  title: "İlk iş",
  cwd: PROJE,
  agent: "claude",
  started_at_ms: SIMDI.getTime(),
  last_event_at_ms: SIMDI.getTime(),
  running: true,
};

const SORU: RoutingHeld = {
  why: "asks",
  question: {
    fingerprint: "iz-1",
    rule: { id: "k3", number: 3, name: "Birden çok modül" },
    from: { agent: "claude", model: "claude-sonnet-5-5", tier: "medium" },
    to: { tier: "heavy", agent: "claude", model: "claude-opus-5-5" },
  },
};
const DURDU: RoutingHeld = {
  why: "stopped",
  rule: { id: "k4", number: 4, name: "Çeviri" },
  to: { tier: "light", agent: "gemini", model: null },
  problem: { kind: "locked_by_policy" },
};

/** Holds a message with "plan" until its question is answered, as the core does. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  acik = true;
  oturumlar: SessionSummary[] = [];
  #dinleyici: (olay: Event) => void = () => {};

  baslat = async () => {};
  olaylariTamamla = async () => {};
  olaylariDinle = (dinleyici: (olay: Event) => void) => {
    this.#dinleyici = dinleyici;
    return () => {};
  };

  #tutulan(metin: string, routing: RoutingInput | undefined): ResponseBody | null {
    if (metin.includes("çevir")) {
      return { type: "routing_held", held: DURDU };
    }
    const cevapli = routing?.answer?.fingerprint === "iz-1";
    return metin.includes("plan") && !cevapli ? { type: "routing_held", held: SORU } : null;
  }

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "agent_status":
        return {
          type: "agent_status",
          agents: (["claude", "codex"] as const).map((agent) => ({
            agent,
            state: { status: "ready" },
            version: null,
          })),
        };
      case "list_models":
        return { type: "models", models: [] };
      case "agent_quota":
        return { type: "agent_quota", quotas: [] };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "project_changes":
        return { type: "project_changes", changes: null };
      case "get_routing":
        return {
          type: "routing",
          settings: {
            on: this.acik,
            rules: [],
            fallback: { tier: "medium", agent: "claude", model: null },
            whole_words: false,
            goes_up_unasked: false,
          },
        };
      case "start_session":
        return (
          this.#tutulan(istek.params.prompt, istek.params.routing) ?? {
            type: "session_started",
            session_id: "s-1",
          }
        );
      case "send_message":
        return this.#tutulan(istek.params.text, istek.params.routing) ?? { type: "accepted" };
      default:
        return { type: "accepted" };
    }
  };

  yayinla(...govdeler: Record<string, unknown>[]): void {
    act(() => {
      govdeler.forEach((govde, sira) => {
        this.#dinleyici({
          seq: sira + 1,
          session_id: "s-1",
          at_ms: SIMDI.getTime(),
          ...govde,
        } as Event);
      });
    });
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

const kutu = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const cip = () => screen.getByRole("button", { name: /^Ajan ve model: / });
const kart = () => screen.findByRole("group", { name: "Daha pahalı modele geçilsin mi?" });

async function yeniOturum(): Promise<void> {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={KABUK} simdi={() => SIMDI} />);
  await userEvent.click(await screen.findByRole("button", { name: "Klasör seç" }));
  await waitFor(() => expect(cekirdek.gonderilen("get_routing").length).toBeGreaterThan(0));
}

async function acikOturum(): Promise<void> {
  cekirdek.oturumlar = [OTURUM];
  render(<CanliUygulama cekirdek={cekirdek} kabuk={KABUK} simdi={() => SIMDI} />);
  await userEvent.click(await screen.findByRole("button", { name: /İlk iş/ }));
}

async function yolla(metin: string): Promise<void> {
  await userEvent.clear(kutu());
  await userEvent.type(kutu(), `${metin}{Enter}`);
}

describe("a new session", () => {
  it("leaves the pick to the rules until the user picks, and only for that chat", async () => {
    await yeniOturum();
    await waitFor(() => expect(cip().textContent).toBe("Modeli kurallar seçer"));
    await yolla("merhaba");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    const [ilk] = cekirdek.gonderilen("start_session");
    expect(ilk).toMatchObject({ params: { routing: { attached: 0, answer: null } } });

    await userEvent.click(screen.getByRole("button", { name: "Yeni" }));
    await userEvent.click(cip());
    const kurallar = () => screen.getByRole("button", { name: "Kurallar seçsin" });
    expect(kurallar().getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: /^Codex CLI/ }));
    expect(kurallar().getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(
      within(screen.getByRole("group", { name: "Codex CLI" })).getAllByRole("button")[0] as Element,
    );
    expect(kurallar().getAttribute("aria-pressed")).toBe("false");
    await userEvent.keyboard("{Escape}");
    await yolla("merhaba");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(2));
    const [, ikinci] = cekirdek.gonderilen("start_session");
    expect(ikinci).toMatchObject({ params: { agent: "codex" } });
    expect(ikinci).not.toHaveProperty("params.routing");

    await userEvent.click(screen.getByRole("button", { name: "Yeni" }));
    expect(cip().textContent).toBe("Modeli kurallar seçer");
  });

  it("has a way back to the rules before it starts", async () => {
    await yeniOturum();
    await waitFor(() => expect(cip().textContent).toBe("Modeli kurallar seçer"));
    await userEvent.click(cip());
    await userEvent.click(screen.getByRole("button", { name: /^Codex CLI/ }));
    await userEvent.click(screen.getByRole("button", { name: "Kurallar seçsin" }));

    expect(cip().textContent).toBe("Modeli kurallar seçer");
  });

  it("says nothing of rules while they are off", async () => {
    cekirdek.acik = false;
    await yeniOturum();

    expect(cip().textContent).toBe("Claude · varsayılan model");
    await userEvent.click(cip());
    expect(screen.queryByRole("button", { name: "Kurallar seçsin" })).toBeNull();
  });

  it("asks before the higher tier and starts with the answer", async () => {
    await yeniOturum();
    await yolla("plan yap");
    const soru = within(await kart());

    expect(soru.getByText("kural 03 · Birden çok modül")).toBeTruthy();
    expect(soru.getByText("senin sıranda Orta → Ağır")).toBeTruthy();
    // Nothing is known of prices, so nothing is said of them.
    expect((await kart()).textContent).not.toMatch(/[$€]|kota/);
    expect(kutu().value).toBe("plan yap");
    await userEvent.click(
      soru.getByRole("button", { name: /Hayır, Claude Sonnet 5\.5 ile başla/ }),
    );

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(2));
    expect(cekirdek.gonderilen("start_session")[1]).toMatchObject({
      params: {
        prompt: "plan yap",
        routing: { attached: 0, answer: { fingerprint: "iz-1", accept: false } },
      },
    });
    await waitFor(() => expect(kutu().value).toBe(""));
    expect(screen.queryByRole("group", { name: "Daha pahalı modele geçilsin mi?" })).toBeNull();
  });
});

it("an agent without a named model is called by its name in the answers", () => {
  const { question } = SORU;
  const from = { ...question.from, model: null, tier: null };
  render(<TutulanKarti tutulan={{ why: "asks", question: { ...question, from } }} yeni etkin />);

  expect(screen.getByText("Hayır, Claude ile başla")).toBeTruthy();
  // A tier that is not known is not made up.
  expect(screen.getByRole("group").textContent).not.toContain("Orta");
});

describe("an open session", () => {
  it("keeps the message in the composer until the question is answered", async () => {
    await acikOturum();
    await yolla("plan yap");
    const soru = within(await kart());
    expect(kutu().value).toBe("plan yap");
    await userEvent.click(soru.getByRole("button", { name: /Evet, bu iş için Claude Opus 5\.5/ }));

    await waitFor(() => expect(cekirdek.gonderilen("send_message")).toHaveLength(2));
    expect(cekirdek.gonderilen("send_message")[1]).toEqual({
      method: "send_message",
      params: {
        session_id: "s-1",
        text: "plan yap",
        delivery: "queue",
        routing: { attached: 0, answer: { fingerprint: "iz-1", accept: true } },
      },
    });
    await waitFor(() => expect(kutu().value).toBe(""));
  });

  it("answers with the number keys once the text field is left", async () => {
    await acikOturum();
    await yolla("plan yap");
    await kart();
    // In the field a digit is a digit.
    await userEvent.type(kutu(), "2{Backspace}");
    expect(cekirdek.gonderilen("send_message")).toHaveLength(1);
    act(() => kutu().blur());
    await userEvent.keyboard("2");

    await waitFor(() => expect(cekirdek.gonderilen("send_message")).toHaveLength(2));
    expect(cekirdek.gonderilen("send_message")[1]).toMatchObject({
      params: { routing: { answer: { accept: false } } },
    });
  });

  it("drops the question once the text is another one", async () => {
    await acikOturum();
    await yolla("plan yap");
    await kart();

    await userEvent.type(kutu(), " ve sil");

    expect(screen.queryByRole("group", { name: "Daha pahalı modele geçilsin mi?" })).toBeNull();
  });

  it("says why a rule stopped the message and leads to the rules", async () => {
    await acikOturum();
    await yolla("bunu çevir");

    const durdu = within(await screen.findByRole("alert", { name: "Mesaj gönderilmedi" }));
    expect(durdu.getByText("kural 04 · Çeviri")).toBeTruthy();
    expect(durdu.getByText("Politika dosyası izin vermiyor: Gemini (Antigravity)")).toBeTruthy();
    expect(kutu().value).toBe("bunu çevir");
    await userEvent.click(durdu.getByRole("button", { name: "Kuralları aç" }));
    expect(await screen.findByText("Model yönlendirme")).toBeTruthy();
  });

  it("shows which rule picked beside the answer and under the composer", async () => {
    await acikOturum();
    cekirdek.yayinla(
      {
        type: "session_started",
        agent: "claude",
        agent_session_id: "a",
        model: "claude-sonnet-5-5",
        cli_version: null,
        cwd: PROJE,
      },
      yonlendirildi("picked", 2, "Test yazma"),
      { type: "user_message", text: "test yaz" },
      { type: "assistant_text", text: "yazdım" },
    );

    const rozet = await screen.findByText("kural 02 seçti");
    expect(rozet.getAttribute("title")).toBe("Test yazma");
    expect(screen.getByText("Sonnet 5.5 · kural 02")).toBeTruthy();
  });
});

const yonlendirildi = (outcome: RoutingOutcome, no: number | null, name = "x") => ({
  type: "model_routed",
  rule: no === null ? null : { id: "k", number: no, name },
  outcome,
  standing: { agent: "claude", model: "sonnet", tier: "medium" },
});

describe("the record", () => {
  const olaylar = (...govdeler: Record<string, unknown>[]) =>
    govdeler.map(
      (govde, sira) => ({ seq: sira + 1, session_id: "s", at_ms: 0, ...govde }) as Event,
    );
  const mesaj = { type: "user_message", text: "m" };
  const cevap = { type: "assistant_text", text: "c" };
  const bloklar = (liste: Event[]) =>
    sohbetDurumu(liste).ogeler.flatMap((oge) => (oge.tur === "ajan" ? [oge.kural] : []));

  it("tells each answer the rule of its own message and no other", () => {
    const liste = olaylar(
      yonlendirildi("picked", 1, "Belge"),
      mesaj,
      cevap,
      mesaj,
      cevap,
      yonlendirildi("declined", 3, "Plan"),
      mesaj,
      cevap,
    );

    expect(bloklar(liste)).toEqual([
      { no: 1, ad: "Belge", sonuc: "picked" },
      null,
      { no: 3, ad: "Plan", sonuc: "declined" },
    ]);
    // The model is still the one the first rule picked.
    expect(sohbetDurumu(liste).kural?.no).toBe(1);
  });

  it("does not take the pick of the session a branch came from for its own", () => {
    const liste = olaylar(
      yonlendirildi("picked", 1),
      {
        type: "session_forked",
        from_session_id: "o",
        from_seq: 1,
        from_at_ms: 0,
        agent: "claude",
        cwd: PROJE,
        title: "t",
        messages: [],
        left_out: 0,
        copied: false,
      },
      mesaj,
      cevap,
    );

    expect(bloklar(liste)).toEqual([null]);
  });

  it("knows the agent a rule picked before that agent has announced itself", () => {
    const secim = {
      ...yonlendirildi("picked", 1),
      standing: { agent: "codex", model: null, tier: "light" },
    };

    expect(sohbetDurumu(olaylar(secim, mesaj)).ajan).toBe("codex");
  });
});
