import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentState } from "../protokol/uretilen/AgentState";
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
  tasimaAcik = true;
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
            moving_chats_on: this.tasimaAcik,
            skill_suggestions_on: false,
          },
        };
      case "set_workspace_settings":
        this.tasimaAcik = istek.params.settings.moving_chats_on;
        return { type: "accepted" };
      case "preview_move":
        return {
          type: "move_preview",
          preview: {
            text: "gidecek metin",
            fingerprint: "p-1",
            opening: [{ from: { kind: "user" }, text: BASLIK }],
            messages: 1,
            approx_tokens: 90,
            masked_lines: 0,
            left_out: 0,
            shortened: 0,
          },
        };
      case "move_session":
        this.oturumlar = [ozet("s-yeni", "codex"), ...this.oturumlar];
        return { type: "session_started", session_id: "s-yeni" };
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

const TASI = "Sohbeti Codex'e taşı";

describe("the way to move a chat", () => {
  it("is not there while the setting is off", async () => {
    cekirdek.tasimaAcik = false;
    await sohbetiAc();

    expect(await menu()).toEqual([
      "Alt sohbet aç",
      "Değişiklikler",
      "Kontrol noktaları",
      "Oturum ağacı",
      "Önce plan iste",
    ]);
    expect(cekirdek.istekler.map((istek) => istek.method)).not.toContain("preview_move");
  });

  it("appears once the user turns the setting on, without a restart", async () => {
    cekirdek.tasimaAcik = false;
    await sohbetiAc();
    await userEvent.click(screen.getByRole("button", { name: "Ayarlar" }));
    await userEvent.click(
      await screen.findByRole("switch", { name: "Sohbeti başka sağlayıcıya taşıma" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Aç" }));
    await waitFor(() => expect(cekirdek.tasimaAcik).toBe(true));
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

    await waitFor(async () => {
      expect(await menu()).toContain(TASI);
    });
  });

  describe("from the menu of agents and models", () => {
    const secici = () => within(screen.getByRole("dialog", { name: "Ajan ve model" }));
    const codexeBak = async () => {
      await userEvent.click(await screen.findByRole("button", { name: /^Ajan ve model: / }));
      await userEvent.click(secici().getByRole("button", { name: /^Codex CLI/ }));
    };

    it("shows what would go before anything does", async () => {
      await sohbetiAc();
      await codexeBak();
      expect(secici().getByText("Bu sohbet Claude ile sürüyor")).toBeTruthy();
      await userEvent.click(secici().getByRole("button", { name: "Codex ile sürdür" }));
      expect(await screen.findByRole("dialog", { name: TASI })).toBeTruthy();
      expect(cekirdek.istekler.map(({ method }) => method)).not.toContain("move_session");
    });

    it("leads to the setting while that is off, or to a new chat", async () => {
      cekirdek.tasimaAcik = false;
      await sohbetiAc();
      await codexeBak();
      expect(secici().queryByRole("button", { name: "Codex ile sürdür" })).toBeNull();
      await userEvent.click(secici().getByRole("button", { name: "Ayarı aç" }));
      expect(
        await screen.findByRole("switch", { name: "Sohbeti başka sağlayıcıya taşıma" }),
      ).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

      await codexeBak();
      await userEvent.click(secici().getByRole("button", { name: "Codex ile yeni sohbet" }));
      expect(
        (await screen.findByRole("button", { name: /^Ajan ve model: / })).textContent,
      ).toContain("Codex");
      expect(screen.queryByRole("dialog", { name: "Ajan ve model" })).toBeNull();
    });
  });

  it("leads only to another provider's agent that can be started", async () => {
    cekirdek.codex = { status: "cli_missing" };
    await sohbetiAc();

    expect(await menu()).toEqual([
      "Alt sohbet aç",
      "Değişiklikler",
      "Kontrol noktaları",
      "Oturum ağacı",
      "Önce plan iste",
    ]);
  });

  it("opens the preview, and after the user's yes the new session with the old one kept", async () => {
    await sohbetiAc();
    expect(await menu()).toContain(TASI);
    await userEvent.click(screen.getByRole("menuitem", { name: TASI }));

    const pencere = within(await screen.findByRole("dialog", { name: TASI }));
    expect(cekirdek.istekler.map((istek) => istek.method)).not.toContain("move_session");
    await userEvent.click(await pencere.findByRole("button", { name: "Taşı" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.istekler.filter((istek) => istek.method === "move_session")).toEqual([
      {
        method: "move_session",
        params: { session_id: "s-1", agent: "codex", fingerprint: "p-1" },
      },
    ]);
    const kart = within(await screen.findByRole("region", { name: "Claude'dan taşınan sohbet" }));
    expect(kart.getByText("Başa sarıyor.")).toBeTruthy();
    expect(kart.getByText("en eski 4 mesaj gitmiyor")).toBeTruthy();
    await userEvent.click(kart.getByRole("button", { name: BASLIK }));
    expect(screen.queryByRole("region", { name: "Claude'dan taşınan sohbet" })).toBeNull();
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
