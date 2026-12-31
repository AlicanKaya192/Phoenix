import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { ErrorCode } from "../protokol/uretilen/ErrorCode";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 22, 10, 0);
const BASLIK = "Geri tuşu";

const ozet = (session_id: string, agent: SessionSummary["agent"]): SessionSummary => ({
  session_id,
  title: BASLIK,
  cwd: "C:/kod/odyssey",
  agent,
  started_at_ms: SIMDI.getTime(),
  last_event_at_ms: SIMDI.getTime(),
  running: false,
});

const OPUS: AgentModel = { id: "opus", name: "Opus", description: "", is_default: false };
const MODELLER: Partial<Record<AgentKind, AgentModel>> = {
  claude: OPUS,
  codex: { id: "luna", name: "Luna", description: "", is_default: false },
};

let seq = 0;
function olay(oturum: string, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: SIMDI.getTime(), ...govde } as Event;
}

const tasinan = () => [
  olay("s-yeni", {
    type: "conversation_received",
    handoff_id: "h-1",
    from_session_id: "s-1",
    from_agent: "claude",
    title: BASLIK,
    messages: [
      { from: { kind: "user" }, text: "Başa sarıyor." },
      { from: { kind: "tools", agent: "claude" }, text: "- Read oynatici.dart" },
      { from: { kind: "agent", agent: "claude" }, text: "Sorun **burada**." },
      { from: { kind: "user" }, text: "Düzelt." },
    ],
    left_out: 4,
  }),
  olay("s-yeni", { type: "handoff_delivered", handoff_id: "h-1" }),
];

class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  /** Why no other agent goes on with the chat. */
  ret: ErrorCode | null = null;
  codex: AgentState = { status: "ready" };
  oturumlar = [ozet("s-1", "claude")];
  gecmis: AgentHistoryEntry[] = [];
  kayitlar: Record<string, Event[]> = {
    "s-1": [
      olay("s-1", {
        type: "session_started",
        agent: "claude",
        cwd: "C:/kod/odyssey",
        model: null,
      }),
      olay("s-1", { type: "user_message", text: BASLIK }),
    ],
    "s-yeni": tasinan(),
  };
  #dinleyici: ((olay: Event) => void) | null = null;

  baslat = async () => {};

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [
            { agent: "claude", state: { status: "ready" }, version: null },
            { agent: "codex", state: this.codex, version: null },
          ],
        };
      case "list_agent_history":
        return { type: "agent_history", entries: this.gecmis };
      case "read_agent_history":
        return { type: "agent_transcript", events: [{ type: "user_message", text: "eski" }] };
      case "get_workspace_settings":
        return {
          type: "workspace_settings",
          settings: {
            worktree_per_session: false,
            skill_suggestions_on: false,
          },
        };
      case "list_models":
        return { type: "models", models: [MODELLER[istek.params.agent] ?? OPUS] };
      case "change_model":
        if (this.ret) {
          throw new IstekHatasi({ code: this.ret, message: "", agent_state: null });
        }
        return { type: "accepted" };
      default:
        return { type: "accepted" };
    }
  };

  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyici = dinleyici;
    return () => {};
  }

  yayinla(olay: Event) {
    act(() => this.#dinleyici?.(olay));
  }

  olaylariTamamla = async (oturum: string) => {
    const kayit = this.kayitlar[oturum] ?? [];
    this.kayitlar[oturum] = [];
    act(() => {
      for (const parca of kayit) {
        this.#dinleyici?.(parca);
      }
    });
  };
}

const kabuk: Kabuk = {
  cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
  klasorSec: async () => null,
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
  cekirdek = new SahteCekirdek();
  localStorage.clear();
});

async function sohbetiAc(ad = BASLIK, kabugu = kabuk) {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabugu} simdi={() => SIMDI} />);
  const kenar = within(screen.getByRole("complementary"));
  await userEvent.click(await kenar.findByRole("button", { name: new RegExp(`^${ad}`) }));
}

/** What the menu under the chat's title offers. */
async function menu(baslik = BASLIK): Promise<string[]> {
  await userEvent.click(screen.getByRole("button", { name: baslik, expanded: false }));
  return screen.getAllByRole("menuitem").map((oge) => oge.textContent ?? "");
}

describe("the menu of agents and models in a chat that goes on", () => {
  const secici = () => within(screen.getByRole("dialog", { name: "Ajan ve model" }));
  const dugmesi = () => screen.findByRole("button", { name: /^Ajan ve model: / });
  const codexinModeli = async () => {
    await userEvent.click(await dugmesi());
    await userEvent.click(secici().getByRole("button", { name: /^Codex CLI/ }));
    await userEvent.click(await secici().findByRole("button", { name: /^Luna/ }));
  };
  const degistirilen = () => cekirdek.istekler.filter(({ method }) => method === "change_model");

  it("has another agent go on with the same chat at once, and asks nothing", async () => {
    await sohbetiAc();
    await codexinModeli();

    expect(degistirilen()).toEqual([
      {
        method: "change_model",
        params: { session_id: "s-1", agent: "codex", model: "luna", effort: null },
      },
    ]);
    expect(screen.queryByRole("dialog", { name: /Codex/ })).toBeNull();
    cekirdek.yayinla(olay("s-1", { type: "agent_changed", agent: "codex" }));
    cekirdek.yayinla(olay("s-1", { type: "model_changed", model: "luna", effort: null }));
    expect((await dugmesi()).textContent).toContain("Luna");
    expect(screen.getAllByText(BASLIK).length).toBeGreaterThan(0);

    // Back to the one before is as short a way.
    await userEvent.click(secici().getByRole("button", { name: /^Claude Code/ }));
    await userEvent.click(await secici().findByRole("button", { name: /^Opus/ }));
    expect(degistirilen().at(-1)).toMatchObject({ params: { session_id: "s-1", agent: "claude" } });
  });

  it("says that the one at work has to finish first", async () => {
    cekirdek.ret = "agent_at_work";
    await sohbetiAc();
    await codexinModeli();

    expect(await screen.findByText(/^Claude şu an çalışıyor/)).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Ajan ve model" })).toBeNull();
  });

  it("says that the policy does not allow it", async () => {
    cekirdek.ret = "locked_by_policy";
    await sohbetiAc();
    await codexinModeli();

    expect(
      await screen.findByText("Politika bir sohbetin başka ajanla sürmesine izin vermiyor."),
    ).toBeTruthy();
  });

  it("has nothing to pick of an agent that cannot be started", async () => {
    cekirdek.codex = { status: "cli_missing" };
    await sohbetiAc();
    await userEvent.click(await dugmesi());
    await userEvent.click(secici().getByRole("button", { name: /^Codex CLI/ }));

    expect(secici().queryByRole("button", { name: /^Luna/ })).toBeNull();
  });
});

describe("the chat that was moved here", () => {
  it("is folded, opens whole and draws what was said as plain text", async () => {
    cekirdek.oturumlar = [ozet("s-yeni", "codex")];
    await sohbetiAc();
    const kart = within(await screen.findByRole("region", { name: "Claude'dan taşınan sohbet" }));
    expect(kart.queryByText("Düzelt.")).toBeNull();
    expect(kart.getByText("Claude · araçlar")).toBeTruthy();
    // Not the user's message, and not Markdown either.
    expect(kart.getByText("Sorun **burada**.")).toBeTruthy();

    await userEvent.click(kart.getByRole("button", { name: "Tamamını göster" }));

    expect(kart.getByText("Düzelt.")).toBeTruthy();
  });

  it("waits above the composer until its turn can start", async () => {
    const [alindi] = tasinan();
    cekirdek.oturumlar = [ozet("s-yeni", "codex")];
    cekirdek.kayitlar["s-yeni"] = [
      alindi as Event,
      olay("s-yeni", {
        type: "turn_waiting",
        text: "[Phoenix] The user moved…",
        reason: "capacity",
        handoff_id: "h-1",
      }),
    ];
    await sohbetiAc();

    const sira = within(await screen.findByRole("region", { name: "Sırada 1 devir" }));
    expect(sira.getByText(BASLIK)).toBeTruthy();
    expect(screen.queryByText(/The user moved/)).toBeNull();
  });
});

it("how far the agent is stands above its chat, and goes with the turn", async () => {
  await sohbetiAc();
  const govde = (tur: Record<string, unknown>) => cekirdek.yayinla(olay("s-1", tur));
  govde({ type: "user_message", text: "devam" });
  expect(screen.queryByRole("progressbar")).toBeNull();
  govde({
    type: "progress_updated",
    steps: [
      { text: "Oku", state: "done" },
      { text: "Yaz", state: "running" },
    ],
    done: 1,
    total: 2,
  });
  const cubuk = screen.getByRole("progressbar");
  expect(cubuk.textContent).toBe("%50");
  expect(cubuk.closest("header")?.textContent).toContain(BASLIK);
  govde({ type: "turn_finished", is_error: false, context: null });
  expect(screen.queryByRole("progressbar")).toBeNull();
});

it("the page the agent serves comes up beside its chat, and the button puts it away", async () => {
  const onizleme = {
    ac: vi.fn(async () => {}),
    yanitla: async () => {},
    yerlestir: async () => {},
    yenile: async () => {},
    ogeSec: async () => {},
    isaretle: async () => {},
    goruntu: async () => null,
    kapat: async () => {},
  };
  await sohbetiAc(BASLIK, { ...kabuk, onizleme });
  const govde = (tur: Record<string, unknown>) => cekirdek.yayinla(olay("s-1", tur));
  govde({ type: "user_message", text: "site yap" });
  expect(screen.queryByRole("complementary", { name: "Önizleme" })).toBeNull();
  govde({ type: "assistant_text", text: "Hazır: http://localhost:5173/" });

  expect(await screen.findByRole("complementary", { name: "Önizleme" })).toBeTruthy();
  expect(onizleme.ac).toHaveBeenCalledWith(
    "http://localhost:5173/",
    expect.anything(),
    expect.anything(),
  );
  await userEvent.click(screen.getByRole("button", { name: "Önizleme" }));
  expect(screen.queryByRole("complementary", { name: "Önizleme" })).toBeNull();
  // Put away, it does not come back by itself.
  govde({ type: "assistant_text", text: "Değiştirdim: http://localhost:5173/" });
  expect(screen.queryByRole("complementary", { name: "Önizleme" })).toBeNull();
});

it("a session the CLI keeps is only read and offers no way to move it", async () => {
  cekirdek.gecmis = [
    {
      agent: "claude",
      agent_session_id: "cli-1",
      title: "Eski sohbet",
      cwd: "C:/kod/odyssey",
      last_active_ms: SIMDI.getTime(),
      in_list: true,
      taken_over: false,
    },
  ];
  await sohbetiAc("Eski sohbet");

  expect(await menu("Eski sohbet")).toEqual([
    "Değişiklikler",
    "Kontrol noktaları",
    "Listeden kaldır",
  ]);
});
