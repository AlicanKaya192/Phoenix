import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { KayitSaglayici } from "../kayit/KayitSaglayici";
import type { KayitTercihi } from "../kayit/kayitTercihi";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { ProjectChanges } from "../protokol/uretilen/ProjectChanges";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { RoutingHeld } from "../protokol/uretilen/RoutingHeld";
import type { SearchResult } from "../protokol/uretilen/SearchResult";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { rehberGoruldu } from "../rehber/goruldu";
import { ACIK_AYAR, SahteVault } from "../vault/sahteVault";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 18, 10, 0);
const PROJE = "C:/kod/odyssey";

/** The core, answering from a script; it records every request. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  oturumlar: SessionSummary[] = [];
  vaultAyari = { ...ACIK_AYAR, on: false };
  kayitlar: Record<string, Event[]> = {};
  baslatmaHatasi: AgentState | null = null;
  ajanDurumu: AgentState = { status: "ready" };
  codexDurumu: AgentState = { status: "ready" };
  gecmis: AgentHistoryEntry[] = [];
  /** Holds the answer to the history request back until it is settled. */
  gecmisBekler: Promise<void> = Promise.resolve();
  kotalar: AgentQuota[] = [];
  /** Why the core does not take a message. */
  tutulan: RoutingHeld | null = null;
  aranan: { kendi: SearchResult[]; cli: SearchResult[] } = { kendi: [], cli: [] };
  modeller: Partial<Record<AgentKind, AgentModel[]>> = {};
  tanimlar: ReturnType<typeof kisi>[] = [];
  dokumler: Record<string, EventKind[]> = {};
  duraklatildi = false;
  modelDegismez = false;
  degisiklikler: ProjectChanges | null = null;
  devirHatasi: "unknown" | "not_ready" | null = null;
  /** Without one the core knows no vault, as before the user turns it on. */
  vault: SahteVault | null = null;
  #dinleyici: ((olay: Event) => void) | null = null;

  baslat = vi.fn(async () => {});

  istek = vi.fn(async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    if (this.vault && istek.method.includes("vault")) {
      return this.vault.istek(istek);
    }
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "list_vault_notes":
        return {
          type: "vault_notes",
          listing: { notes: [], folders: [], left_out: 0 },
        };
      case "get_vault_settings":
        return { type: "vault_settings", settings: this.vaultAyari, folder: "C:/ev/Phoenix/vault" };
      case "remove_session": {
        const { session_id } = istek.params;
        this.oturumlar = this.oturumlar.map((oturum) =>
          oturum.session_id === session_id ? { ...oturum, removed: true } : oturum,
        );
        return { type: "accepted" };
      }
      case "agent_status":
        return {
          type: "agent_status",
          agents: [
            { agent: "claude", state: this.ajanDurumu, version: null },
            { agent: "codex", state: this.codexDurumu, version: "0.179.0" },
          ],
        };
      case "list_models": {
        const modeller = this.modeller[istek.params.agent];
        if (!modeller) {
          throw new IstekHatasi({ code: "internal", message: "no list", agent_state: null });
        }
        return { type: "models", models: modeller };
      }
      case "search_sessions": {
        const aranan = istek.params.query;
        const bul = (liste: SearchResult[]) =>
          liste.filter((sonuc) => sonuc.snippet.some((parca) => parca.text.includes(aranan)));
        return {
          type: "search_results",
          results: bul(this.aranan.kendi),
          in_agent_history: bul(this.aranan.cli),
        };
      }
      case "get_agent_definitions":
        return {
          type: "agent_definitions",
          definitions: this.tanimlar.map(({ tanim }) => tanim),
          roles: [],
          standings: this.tanimlar.map(({ tanim, agents }) => ({
            definition_id: tanim.id,
            permissions: tanim.permissions,
            agents,
          })),
        };
      case "agent_quota":
        return { type: "agent_quota", quotas: this.kotalar };
      case "list_agent_history":
        await this.gecmisBekler;
        return { type: "agent_history", entries: this.gecmis };
      case "get_permission_settings":
        return {
          type: "permission_settings",
          settings: {
            shell_mode: "ask_always",
            file_mode: "free_in_project",
            rules: [],
            codex: { approval: "every_action", write_scope: "project_folder" },
            codex_warning_hidden: false,
            saved_rules_on: false,
            secret_files_unasked: false,
            spoken_harm_unasked: false,
            spoken_search_unasked: false,
            opened: [],
            computer: "off",
          },
        };
      case "project_changes":
        return { type: "project_changes", changes: this.degisiklikler };
      case "file_difference":
        return {
          type: "file_difference",
          difference: {
            file: this.degisiklikler?.files[0] as ChangedFile,
            truncated: false,
            hunks: [
              {
                old_start: 1,
                old_count: 0,
                new_start: 1,
                new_count: 1,
                heading: "",
                lines: [{ old_line: null, new_line: 7, kind: "added", text: "yeni satır" }],
              },
            ],
          },
        };
      case "list_checkpoints":
        return { type: "checkpoints", checkpoints: [] };
      case "measure_context":
      case "compact_session":
        return { type: "accepted" };
      case "change_model":
        if (this.modelDegismez) {
          throw new IstekHatasi({ code: "internal", message: "no", agent_state: null });
        }
        return { type: "accepted" };
      case "send_message":
        return this.tutulan ? { type: "routing_held", held: this.tutulan } : { type: "accepted" };
      case "get_agent_limits":
        return {
          type: "agent_limits",
          limits: { max_running_turns: 4 },
          paused: this.duraklatildi,
        };
      case "pause_all":
      case "resume_all":
        this.duraklatildi = istek.method === "pause_all";
        return { type: "accepted" };
      case "read_agent_history":
        return {
          type: "agent_transcript",
          events: this.dokumler[istek.params.agent_session_id] ?? [],
        };
      case "remove_agent_session":
        this.gecmis = this.gecmis.map((girdi) =>
          girdi.agent_session_id === istek.params.agent_session_id
            ? { ...girdi, in_list: false }
            : girdi,
        );
        return { type: "accepted" };
      case "add_agent_sessions":
        this.gecmis = this.gecmis.map((girdi) =>
          istek.params.agent_session_ids.includes(girdi.agent_session_id)
            ? { ...girdi, in_list: true }
            : girdi,
        );
        return { type: "accepted" };
      case "start_session":
        if (this.baslatmaHatasi) {
          throw new IstekHatasi({
            code: "agent_not_ready",
            message: "the agent cannot start",
            agent_state: this.baslatmaHatasi,
          });
        }
        return { type: "session_started", session_id: "s-yeni" };
      case "hand_off":
      case "hand_off_to_new":
        if (this.devirHatasi) {
          throw new IstekHatasi({
            code: this.devirHatasi === "unknown" ? "unknown_session" : "agent_not_ready",
            message: "refused",
            agent_state: this.devirHatasi === "unknown" ? null : { status: "login_required" },
          });
        }
        return {
          type: "handed_off",
          handoff_id: "h-1",
          to_session_id: istek.method === "hand_off" ? istek.params.to_session_id : "s-devredilen",
        };
      default:
        return { type: "accepted" };
    }
  });

  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyici = dinleyici;
    return () => {
      this.#dinleyici = null;
    };
  }

  readonly #verilenler = new Set<Event>();

  // Like the client, it hands over each event of the record once.
  olaylariTamamla = vi.fn(async (oturum: string) => {
    for (const olay of this.kayitlar[oturum] ?? []) {
      if (!this.#verilenler.has(olay)) {
        this.#verilenler.add(olay);
        this.#dinleyici?.(olay);
      }
    }
  });

  yayinla(...olaylar: Event[]): void {
    act(() => {
      for (const olay of olaylar) {
        this.#dinleyici?.(olay);
      }
    });
  }

  gonderilen(yontem: Request["method"]): Request[] {
    return this.istekler.filter((istek) => istek.method === yontem);
  }
}

function sahteKabuk(secilecek: string | null = PROJE): Kabuk {
  return {
    cekirdekBaglantisi: vi.fn(async () => ({ port: 1, token: "t" })),
    klasorSec: vi.fn(async () => secilecek),
    disaridaAc: vi.fn(async () => {}),
    acilistaBaslat: vi.fn(async () => false),
    acilistaBaslatAyarla: vi.fn(async () => {}),
    girisTerminaliAc: vi.fn(async () => {}),
    discordDurumu: vi.fn(async () => {}),
    pencereDurumu: vi.fn(async () => ({ kendiCercevesi: true, kaplamis: false })),
    pencereyiKucult: vi.fn(async () => {}),
    pencereyiKapla: vi.fn(async () => {}),
    pencereyiKapat: vi.fn(async () => {}),
  };
}

let seq = 0;
function olay(oturum: string, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: SIMDI.getTime(), ...govde } as Event;
}

function oturum(
  kimlik: string,
  baslik: string,
  son: Date,
  ajan: SessionSummary["agent"] = "claude",
): SessionSummary {
  return {
    session_id: kimlik,
    title: baslik,
    cwd: PROJE,
    agent: ajan,
    started_at_ms: son.getTime(),
    last_event_at_ms: son.getTime(),
    running: false,
  };
}

let cekirdek: SahteCekirdek;

beforeEach(() => {
  cekirdek = new SahteCekirdek();
  // The theme choice is kept between starts; each test starts afresh.
  localStorage.clear();
});

function ac(kabuk: Kabuk = sahteKabuk()) {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  return kabuk;
}

/** An agent of the user's, and the programs that can be held to its permissions. */
const kisi = (ad: string, agents: AgentKind[]) => ({
  tanim: {
    id: ad,
    name: ad,
    role: "",
    permissions: { read_files: true, write_files: true, run_commands: true, use_web: true },
    role_id: null,
  },
  agents,
});

const kenar = () => within(screen.getByRole("complementary"));

/** The sidebar's rows that stand under its last one. */
async function digerleri() {
  await userEvent.click(await kenar().findByRole("button", { name: "Diğer", expanded: false }));
  return within(screen.getByRole("menu", { name: "Diğer" }));
}
const yazmaKutusu = () => screen.getByRole("textbox", { name: "Mesaj" });

async function projeSec(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));
  await waitFor(() => expect(kenar().getByText("odyssey")).toBeTruthy());
}

async function yazVeGonder(metin: string): Promise<void> {
  await userEvent.type(yazmaKutusu(), metin);
  await userEvent.keyboard("{Enter}");
}

function gecmisGirdisi(kimlik: string, baslik: string, cwd: string, listede = false) {
  return {
    agent: "claude",
    agent_session_id: kimlik,
    title: baslik,
    cwd,
    last_active_ms: new Date(2026, 11, 18, 9).getTime(),
    in_list: listede,
  } satisfies AgentHistoryEntry;
}

describe("CanliUygulama: the title bar", () => {
  it.each([
    ["the chat", null],
    ["the settings", "Ayarlar"],
  ])("closes the window through the shell from %s", async (_yer, dugme) => {
    const kabuk = ac();
    if (dugme) {
      await userEvent.click(kenar().getByRole("button", { name: dugme }));
    }

    await userEvent.click(await screen.findByRole("button", { name: "Kapat" }));
    expect(kabuk.pencereyiKapat).toHaveBeenCalledOnce();
  });
});

describe("CanliUygulama: the start", () => {
  const YAVASLAR = ["agent_status", "find_local_models", "list_agent_history", "ask_agent_quota"];

  /** The looks at the agents and their files never answer. */
  function yavaslarBeklesin() {
    const cevapla = cekirdek.istek.getMockImplementation();
    cekirdek.istek.mockImplementation(async (istek) =>
      YAVASLAR.includes(istek.method)
        ? new Promise(() => {})
        : (cevapla?.(istek) ?? { type: "accepted" }),
    );
  }

  it("shows the sessions and the open chat without waiting for the agents", async () => {
    cekirdek.oturumlar = [oturum("s-1", "Geri tuşu", SIMDI)];
    cekirdek.kayitlar = { "s-1": [olay("s-1", { type: "user_message", text: "konumu sakla" })] };
    localStorage.setItem("phoenix.bolmeler", '{"oturumlar":["s-1"],"odak":0}');
    yavaslarBeklesin();
    ac();

    expect(await kenar().findByText("Geri tuşu")).toBeTruthy();
    expect(await screen.findByText("konumu sakla")).toBeTruthy();
  });

  it("does not say there are no sessions before it knows", async () => {
    let gelsin = () => {};
    const cevapla = cekirdek.istek.getMockImplementation();
    const bekler = new Promise<void>((coz) => {
      gelsin = coz;
    });
    cekirdek.istek.mockImplementation(async (istek) => {
      if (istek.method === "list_sessions") {
        await bekler;
      }
      return cevapla?.(istek) ?? { type: "accepted" };
    });
    ac();
    await waitFor(() => expect(cekirdek.istek).toHaveBeenCalled());
    expect(kenar().queryByText("Henüz oturum yok")).toBeNull();

    gelsin();

    expect(await kenar().findByText("Henüz oturum yok")).toBeTruthy();
  });

  it("offers the control room before the first session", async () => {
    ac();
    await userEvent.click(screen.getByRole("button", { name: "Kontrol odası" }));

    expect(await screen.findByRole("main", { name: "Kontrol odası" })).toBeTruthy();
  });

  it("asks the agents for the usage by itself, and again on return but not at once", async () => {
    const an = vi.spyOn(Date, "now");
    const sorulan = () => cekirdek.gonderilen("ask_agent_quota").length;
    ac();
    await waitFor(() => expect(sorulan()).toBe(1));
    expect(cekirdek.gonderilen("ask_agent_quota")[0]).toEqual({
      method: "ask_agent_quota",
      params: { utc_offset_mins: -new Date().getTimezoneOffset() },
    });

    window.dispatchEvent(new Event("focus"));
    expect(sorulan()).toBe(1);

    an.mockReturnValue(Date.now() + 3 * 60_000);
    window.dispatchEvent(new Event("focus"));
    expect(sorulan()).toBe(2);
    an.mockRestore();
  });

  it("shows the usage the agents told when asked", async () => {
    const cevapla = cekirdek.istek.getMockImplementation();
    cekirdek.istek.mockImplementation(async (istek) =>
      istek.method === "ask_agent_quota"
        ? {
            type: "agent_quota",
            quotas: [
              {
                agent: "claude",
                at_ms: SIMDI.getTime(),
                windows: [
                  { name: "five_hour", utilization: 40, resets_at_ms: null, duration_mins: 300 },
                ],
              },
            ],
          }
        : (cevapla?.(istek) ?? { type: "accepted" }),
    );
    ac();

    expect(await kenar().findByText("%40")).toBeTruthy();
  });
});

describe("CanliUygulama: the control room", () => {
  const kart = (ad: string) => within(screen.getByRole("region", { name: ad }));
  const basladi = (kimlik: string, ajan: string, model: string) =>
    olay(kimlik, {
      type: "session_started",
      agent: ajan,
      agent_session_id: null,
      model,
      cli_version: null,
      cwd: PROJE,
    });

  beforeEach(() => {
    cekirdek.oturumlar = [
      { ...oturum("s-1", "Geri tuşu", SIMDI), running: true },
      { ...oturum("s-2", "Testler", SIMDI, "codex"), running: true },
      oturum("s-3", "Eski iş", SIMDI),
    ];
    cekirdek.kayitlar = {
      "s-1": [
        basladi("s-1", "claude", "claude-opus-5-5"),
        olay("s-1", { type: "user_message", text: "konumu sakla" }),
      ],
      "s-2": [basladi("s-2", "codex", "gpt-5-codex")],
    };
  });

  async function odayiAc(): Promise<void> {
    ac();
    await userEvent.click(await kenar().findByRole("button", { name: /Geri tuşu/ }));
    await userEvent.click(screen.getByRole("button", { name: "Kontrol odası" }));
    await screen.findByText("gpt-5-codex");
  }

  it("opens from the chat with every running agent and goes back to it", async () => {
    await odayiAc();

    expect(kart("Ajanlar").getByText("1 etkin · 1 boşta · en çok 4 eşzamanlı")).toBeTruthy();
    expect(kart("Ajanlar").getByText("konumu sakla")).toBeTruthy();
    expect(kart("Ajanlar").getAllByText("bilinmiyor")).toHaveLength(2);
    expect(screen.queryByText("Eski iş")).toBeNull();
    expect(cekirdek.olaylariTamamla).not.toHaveBeenCalledWith("s-3");

    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));

    expect(yazmaKutusu()).toBeTruthy();
  });

  it("follows the events as they come", async () => {
    await odayiAc();

    cekirdek.yayinla(
      olay("s-1", {
        type: "permission_requested",
        request_id: "p-1",
        fingerprint: "f",
        tool_use_id: null,
        tool: "Bash",
        input: { command: "pytest -q" },
        risk: "normal",
      }),
      olay("s-2", {
        type: "turn_finished",
        is_error: false,
        context: { used_tokens: 61_000, window_tokens: 258_400 },
      }),
    );

    expect(kart("Ajanlar").getByText("Onay bekliyor")).toBeTruthy();
    expect(kart("Ajanlar").getByText("pytest -q")).toBeTruthy();
    expect(kart("Ajanlar").getByText("%24")).toBeTruthy();
    expect(kart("Ajanlar").getByText("61.0k")).toBeTruthy();
    expect(kart("Etkinlik").getByText("izin istedi")).toBeTruthy();
  });

  it("warns about an agent that may be stuck", async () => {
    await odayiAc();

    cekirdek.yayinla(olay("s-1", { type: "agent_quiet", quiet_secs: 300, open_tool: null }));

    expect(kart("Ajanlar").getByText("5 dk'dır olay yok · takılmış olabilir")).toBeTruthy();
  });

  it("stops everything and goes on", async () => {
    await odayiAc();

    await userEvent.click(screen.getByRole("button", { name: "Hepsini durdur" }));
    cekirdek.yayinla(olay("s-1", { type: "agent_suspended" }));

    expect(cekirdek.gonderilen("pause_all")).toHaveLength(1);
    expect(await screen.findByText("Hepsi durduruldu")).toBeTruthy();
    expect(screen.getByText("yeni tur başlamıyor, 1 ajan askıda")).toBeTruthy();
    expect(kart("Ajanlar").getByText("Askıda")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Sürdür" }));

    expect(cekirdek.gonderilen("resume_all")).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText("Hepsi durduruldu")).toBeNull());
  });

  it("shows that everything was stopped before it was opened", async () => {
    cekirdek.duraklatildi = true;
    await odayiAc();

    expect(await screen.findByText("Hepsi durduruldu")).toBeTruthy();
  });

  it("shows an agent that starts while it is open", async () => {
    await odayiAc();
    cekirdek.oturumlar = [
      ...cekirdek.oturumlar,
      { ...oturum("s-4", "Telefondan gelen iş", SIMDI), running: true },
    ];

    cekirdek.yayinla(basladi("s-4", "claude", "claude-haiku-5-5"));

    expect(await kart("Ajanlar").findByText("claude-haiku-5-5")).toBeTruthy();
  });

  it("draws the team and answers the chosen agent's approval", async () => {
    await odayiAc();
    await userEvent.click(screen.getByRole("button", { name: "Ekip" }));
    cekirdek.yayinla(
      olay("s-1", {
        type: "handoff_sent",
        handoff_id: "h-1",
        to_session_id: "s-2",
        to_agent: "codex",
      }),
      olay("s-2", {
        type: "handoff_received",
        handoff_id: "h-1",
        from_session_id: "s-1",
        from_agent: "claude",
        note: "testleri sen koş",
        shared: null,
      }),
      olay("s-2", {
        type: "permission_requested",
        request_id: "p-9",
        fingerprint: "abc",
        tool_use_id: null,
        tool: "commandExecution",
        input: { command: "pytest -q" },
        risk: "normal",
      }),
    );

    const ayrinti = () => within(screen.getByRole("complementary"));
    await userEvent.click(screen.getByRole("button", { name: /^Claude/ }));
    expect(ayrinti().getByText("konumu sakla")).toBeTruthy();
    expect(ayrinti().queryByText("pytest -q")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /^Codex/ }));
    expect(ayrinti().getByText("Claude → Codex")).toBeTruthy();
    expect(ayrinti().getByText("testleri sen koş")).toBeTruthy();
    expect(screen.getByText("devir ×1")).toBeTruthy();
    expect(screen.getByText("1 bekliyor")).toBeTruthy();

    await userEvent.click(ayrinti().getByRole("button", { name: /Evet, bir kez/ }));
    expect(cekirdek.gonderilen("answer_permission")).toEqual([
      {
        method: "answer_permission",
        params: { request_id: "p-9", fingerprint: "abc", decision: "allow_once" },
      },
    ]);
  });

  it("shows what one agent handed to another", async () => {
    await odayiAc();

    cekirdek.yayinla(
      olay("s-2", {
        type: "handoff_received",
        handoff_id: "h-1",
        from_session_id: "s-1",
        from_agent: "claude",
        note: "testleri sen koş",
        shared: null,
      }),
    );

    expect(kart("Ajanlar arası").getByText("testleri sen koş")).toBeTruthy();
  });
});

describe("CanliUygulama: the CLI's own sessions", () => {
  const pencere = () =>
    within(screen.getByRole("dialog", { name: "Claude Code oturumlarını listele" }));

  async function pencereyiAc(): Promise<void> {
    await userEvent.click(await screen.findByRole("button", { name: "Menü" }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: "Claude Code oturumlarını listele" }),
    );
    await screen.findByRole("dialog", { name: "Claude Code oturumlarını listele" });
  }

  beforeEach(() => {
    cekirdek.gecmis = [
      gecmisGirdisi("aaaa-1111", "Ders listesinde arama kutusu", "C:/kod/odyssey"),
      gecmisGirdisi("bbbb-2222", "Giriş ekranı denetimi", "C:/kod/odyssey-web"),
      gecmisGirdisi("cccc-3333", "Kopya kâğıdım paneli", "C:/kod/odyssey", true),
    ];
  });

  it("opens the list from the title bar menu with every session and marks the listed ones", async () => {
    ac();

    await pencereyiAc();

    expect(pencere().getByText("3 oturum")).toBeTruthy();
    expect(pencere().getByRole("checkbox", { name: "Ders listesinde arama kutusu" })).toBeTruthy();
    const listede = pencere().getByRole("checkbox", { name: "Kopya kâğıdım paneli" });
    expect((listede as HTMLInputElement).disabled).toBe(true);
    expect(within(listede.closest("label") as HTMLElement).getByText("listede")).toBeTruthy();
    expect(
      pencere().getByText("Oturumlar kopyalanmaz ve değiştirilmez; bulunduğu yerden okunur."),
    ).toBeTruthy();
  });

  it("says the sessions are being read until they come", async () => {
    let bitir = () => {};
    cekirdek.gecmisBekler = new Promise((coz) => {
      bitir = coz;
    });
    ac();
    await pencereyiAc();
    expect(pencere().getByText("Oturumlar okunuyor…")).toBeTruthy();

    bitir();

    expect(await pencere().findByText("3 oturum")).toBeTruthy();
    expect(pencere().queryByText("Oturumlar okunuyor…")).toBeNull();
  });

  it("finds sessions by title or folder", async () => {
    ac();
    await pencereyiAc();

    await userEvent.type(pencere().getByRole("searchbox"), "WEB");

    expect(pencere().queryByRole("checkbox", { name: "Ders listesinde arama kutusu" })).toBeNull();
    expect(pencere().getByRole("checkbox", { name: "Giriş ekranı denetimi" })).toBeTruthy();
  });

  it("adds the chosen sessions to the list and shows them in the sidebar", async () => {
    ac();
    await pencereyiAc();

    await userEvent.click(pencere().getByRole("checkbox", { name: "Giriş ekranı denetimi" }));
    expect(pencere().getByText("1 seçili")).toBeTruthy();
    await userEvent.click(pencere().getByRole("button", { name: "Listeye ekle" }));

    expect(cekirdek.gonderilen("add_agent_sessions")).toEqual([
      {
        method: "add_agent_sessions",
        params: { agent: "claude", agent_session_ids: ["bbbb-2222"] },
      },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await userEvent.click(await kenar().findByText("Giriş ekranı denetimi"));

    await userEvent.click(
      await screen.findByRole("button", { name: "Giriş ekranı denetimi", expanded: false }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: "Listeden kaldır" }));

    expect(cekirdek.gonderilen("remove_agent_session")).toEqual([
      {
        method: "remove_agent_session",
        params: { agent: "claude", agent_session_id: "bbbb-2222" },
      },
    ]);
    await waitFor(() => expect(screen.queryByText("Giriş ekranı denetimi")).toBeNull());
  });

  it("closes without adding when the user cancels", async () => {
    ac();
    await pencereyiAc();

    await userEvent.click(pencere().getByRole("checkbox", { name: "Giriş ekranı denetimi" }));
    await userEvent.click(pencere().getByRole("button", { name: "İptal" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.gonderilen("add_agent_sessions")).toEqual([]);
  });

  it("shows a listed session read-only, read where the CLI keeps it", async () => {
    cekirdek.dokumler["cccc-3333"] = [
      { type: "user_message", text: "paneli yap" },
      { type: "assistant_text", text: "Paneli ekledim." },
    ];
    ac();

    await userEvent.click(await kenar().findByText("Kopya kâğıdım paneli"));

    expect(await screen.findByText("Paneli ekledim.")).toBeTruthy();
    expect(cekirdek.gonderilen("read_agent_history")).toEqual([
      {
        method: "read_agent_history",
        params: { agent: "claude", agent_session_id: "cccc-3333" },
      },
    ]);
    expect((yazmaKutusu() as HTMLTextAreaElement).disabled).toBe(true);
    expect(screen.getByText("odyssey · salt okunur")).toBeTruthy();
  });
});

describe("CanliUygulama: connected agents on the first screen", () => {
  const satir = async () => {
    const liste = within(await screen.findByRole("region", { name: "Bağlı ajanlar" }));
    return liste.getByText("Claude Code").closest(".acc") as HTMLElement;
  };

  it("shows Claude Code as signed in when the core reports it ready", async () => {
    ac();

    const claude = within(await satir());

    expect(claude.getByText("Giriş yapıldı")).toBeTruthy();
    expect(claude.getByText("bulundu")).toBeTruthy();
    expect(cekirdek.gonderilen("agent_status")).toHaveLength(1);
  });

  it("shows a sign-in as needed, with no terminal button the shell cannot open", async () => {
    cekirdek.ajanDurumu = { status: "login_required" };
    ac();

    const claude = within(await satir());

    expect(claude.getByText("Giriş gerekli")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Giriş için terminali aç" })).toBeNull();
  });

  it("shows a missing CLI as not installed", async () => {
    cekirdek.ajanDurumu = { status: "cli_missing" };
    ac();

    const claude = within(await satir());

    expect(claude.getByText("Bulunamadı")).toBeTruthy();
    expect(claude.getByText("kurulu değil")).toBeTruthy();
  });

  it("shows the installed version when it is not supported", async () => {
    cekirdek.ajanDurumu = { status: "version_unsupported", installed: "2.0.9", minimum: "2.1.332" };
    ac();

    const claude = within(await satir());

    expect(claude.getByText("Desteklenmiyor")).toBeTruthy();
    expect(claude.getByText("2.0.9 · bulundu")).toBeTruthy();
  });

  it("asks the core again when the user scans again", async () => {
    cekirdek.ajanDurumu = { status: "login_required" };
    ac();
    await satir();

    cekirdek.ajanDurumu = { status: "ready" };
    await userEvent.click(screen.getByRole("button", { name: "Yeniden tara" }));

    await waitFor(async () =>
      expect(within(await satir()).getByText("Giriş yapıldı")).toBeTruthy(),
    );
    expect(cekirdek.gonderilen("agent_status")).toHaveLength(2);
  });
});

describe("CanliUygulama", () => {
  it("lists a session that was started elsewhere, by its first message and folder", async () => {
    ac();
    await waitFor(() => expect(cekirdek.gonderilen("list_sessions")).toHaveLength(1));

    const yeni = { ...oturum("s-9", "Telefondan gelen iş", SIMDI), running: true };
    cekirdek.oturumlar = [{ ...yeni, cwd: "" }];
    cekirdek.yayinla(olay("s-9", { type: "user_message", text: "Telefondan gelen iş" }));
    await userEvent.click(await kenar().findByText("Telefondan gelen iş"));
    // The agent says where it works a moment later.
    expect(screen.getByText(/^Proje seçilmedi · tur sürüyor/)).toBeTruthy();
    cekirdek.oturumlar = [yeni];
    cekirdek.yayinla(
      olay("s-9", {
        type: "session_started",
        agent: "claude",
        agent_session_id: null,
        model: "claude-opus-5-6",
        cli_version: null,
        cwd: PROJE,
      }),
    );

    expect(await screen.findByText(/^odyssey · tur sürüyor/)).toBeTruthy();
    cekirdek.yayinla(olay("s-9", { type: "user_message", text: "devam" }));
    expect(cekirdek.gonderilen("list_sessions")).toHaveLength(3);
  });

  it("lists a chat beside another below that one, once it answers something", async () => {
    const yan = { ...oturum("s-2", "En kalabalık şehir", SIMDI), beside_session: "s-1" };
    cekirdek.oturumlar = [oturum("s-1", "Kırmızı araba çiz", SIMDI), yan];
    ac();
    await userEvent.click(await kenar().findByText("Kırmızı araba çiz"));
    expect(kenar().queryByText("En kalabalık şehir")).toBeNull();
    expect(localStorage.getItem("phoenix.acikSohbet")).toBe("s-1");

    cekirdek.oturumlar = [oturum("s-1", "Kırmızı araba çiz", SIMDI), { ...yan, under: "s-1" }];
    cekirdek.yayinla(olay("s-2", { type: "opened_under", parent_session_id: "s-1" }));
    await kenar().findByText("En kalabalık şehir");
    expect(kenar().getByRole("button", { name: "Alt sohbetleri gizle" })).toBeTruthy();
  });

  it("marks a chat that was begun by voice, and says so under the pointer", async () => {
    cekirdek.oturumlar = [
      { ...oturum("s-1", "Kırmızı araba çiz", SIMDI), spoken: true },
      oturum("s-2", "Testleri düzelt", SIMDI),
    ];
    ac();
    await kenar().findByText("Testleri düzelt");
    const isaretler = kenar().getAllByRole("img", { name: "Bu sohbet sesle açıldı" });
    expect(isaretler).toHaveLength(1);
    const [isaret] = isaretler as [HTMLElement];
    expect(isaret.closest("button")?.textContent).toContain("Kırmızı araba çiz");

    expect(screen.queryByRole("tooltip")).toBeNull();
    await userEvent.hover(isaret);
    expect(screen.getByRole("tooltip").textContent).toBe("Bu sohbet sesle açıldı");
    await userEvent.unhover(isaret);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("marks a chat that was begun at the phone, and says so under the pointer", async () => {
    cekirdek.oturumlar = [
      { ...oturum("s-1", "Kırmızı araba çiz", SIMDI), by_phone: true },
      oturum("s-2", "Testleri düzelt", SIMDI),
    ];
    ac();
    const isaret = await kenar().findByRole("img", { name: "Bu sohbet telefondan açıldı" });
    expect(isaret.closest("button")?.textContent).toContain("Kırmızı araba çiz");
    await userEvent.hover(isaret);
    expect(screen.getByRole("tooltip").textContent).toBe("Bu sohbet telefondan açıldı");
  });

  it("lets go of an open chat that was deleted at the phone", async () => {
    cekirdek.oturumlar = [
      oturum("s-1", "Kırmızı araba çiz", SIMDI),
      oturum("s-2", "Testleri düzelt", SIMDI),
    ];
    ac();
    await userEvent.click(await kenar().findByText("Kırmızı araba çiz"));
    act(() => cekirdek.yayinla(olay("s-1", { type: "user_message", text: "Bir de tekerlek" })));
    expect(await screen.findByText("Bir de tekerlek")).toBeTruthy();

    cekirdek.oturumlar = [oturum("s-2", "Testleri düzelt", SIMDI)];
    act(() => cekirdek.yayinla({ ...olay("s-1", { type: "session_deleted" }), seq: 0 }));
    await waitFor(() => expect(kenar().queryByText("Kırmızı araba çiz")).toBeNull());
    expect(kenar().getByText("Testleri düzelt")).toBeTruthy();
    expect(screen.queryByText("Bir de tekerlek")).toBeNull();
    // It is gone already; nothing is asked for again.
    expect(cekirdek.gonderilen("delete_session")).toEqual([]);
  });

  it("no longer lists a chat that the island took off the list", async () => {
    cekirdek.oturumlar = [oturum("s-9", "Ankara'da hava nasıl?", SIMDI)];
    ac();
    await kenar().findByText("Ankara'da hava nasıl?");

    cekirdek.oturumlar = [];
    act(() => {
      const newValue = JSON.stringify({ oturum: "s-9", anMs: 1 });
      const haber = new StorageEvent("storage", { key: "phoenix.ada.kaldirilan", newValue });
      window.dispatchEvent(haber);
    });

    await waitFor(() => expect(kenar().queryByText("Ankara'da hava nasıl?")).toBeNull());
  });

  it("connects and fills the sidebar from the session list, by date", async () => {
    cekirdek.oturumlar = [
      oturum("s-1", "İzin testi", new Date(2026, 11, 18, 9)),
      oturum("s-2", "Dünkü iş", new Date(2026, 11, 17, 15)),
    ];
    ac();

    await waitFor(() => expect(kenar().getByText("İzin testi")).toBeTruthy());
    expect(cekirdek.baslat).toHaveBeenCalled();
    expect(kenar().getByText("Bugün")).toBeTruthy();
    expect(kenar().getByText("Dün")).toBeTruthy();
    expect(kenar().getByText("Dünkü iş")).toBeTruthy();
  });

  it("loads a past session's events when it is clicked and lets the user continue it", async () => {
    cekirdek.oturumlar = [oturum("s-1", "İzin testi", new Date(2026, 11, 18, 9))];
    cekirdek.kayitlar["s-1"] = [
      olay("s-1", { type: "user_message", text: "dosyaya merhaba yaz" }),
      olay("s-1", { type: "assistant_text", text: "Dosyayı yazıyorum." }),
      olay("s-1", { type: "session_ended", reason: "agent_exited" }),
    ];
    ac();

    await userEvent.click(await kenar().findByText("İzin testi"));
    expect(await screen.findByText("Dosyayı yazıyorum.")).toBeTruthy();
    await userEvent.type(yazmaKutusu(), "şimdi testleri de yaz");
    await userEvent.keyboard("{Enter}");

    expect(cekirdek.olaylariTamamla).toHaveBeenCalledWith("s-1");
    expect(screen.queryByText("odyssey · salt okunur")).toBeNull();
    await waitFor(() =>
      expect(cekirdek.gonderilen("send_message")).toEqual([
        {
          method: "send_message",
          params: { session_id: "s-1", text: "şimdi testleri de yaz", delivery: "queue" },
        },
      ]),
    );
  });

  it("asks the shell for a folder and shows the chosen one in the sidebar", async () => {
    const kabuk = ac();
    expect(kenar().getByText("Proje seçilmedi")).toBeTruthy();

    await projeSec();

    expect(kabuk.klasorSec).toHaveBeenCalledTimes(1);
    expect(kenar().getByText(PROJE)).toBeTruthy();
  });

  it("starts a session in the chosen folder with the first message", async () => {
    ac();
    await projeSec();

    await yazVeGonder("testleri çalıştır");

    await waitFor(() =>
      expect(cekirdek.gonderilen("start_session")).toEqual([
        {
          method: "start_session",
          params: {
            cwd: PROJE,
            prompt: "testleri çalıştır",
            agent: "claude",
            model: null,
            definition_id: null,
            // Nothing was picked by hand, so the rules may, where they are on.
            routing: { attached: 0, answer: null },
          },
        },
      ]),
    );
    expect((yazmaKutusu() as HTMLTextAreaElement).value).toBe("");
  });

  it("queues a message written while a turn runs", async () => {
    ac();
    await projeSec();
    await yazVeGonder("başla");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    cekirdek.yayinla(olay("s-yeni", { type: "user_message", text: "başla" }));

    await yazVeGonder("testleri de çalıştır");

    await waitFor(() =>
      expect(cekirdek.gonderilen("send_message")).toEqual([
        {
          method: "send_message",
          params: { session_id: "s-yeni", text: "testleri de çalıştır", delivery: "queue" },
        },
      ]),
    );
  });

  it.each([
    [{ status: "cli_missing" }, "Claude Code bu bilgisayarda bulunamadı"],
    [{ status: "login_required" }, "Claude Code'a giriş yapılmamış"],
    [
      { status: "version_unsupported", installed: "2.0.9", minimum: "2.1.332" },
      "Claude Code sürümü desteklenmiyor",
    ],
    [
      { status: "version_untested", installed: "2.2.0", newest_known: "2.1.332" },
      "Claude sürümü tanınmıyor",
    ],
  ] as [AgentState, string][])(
    "shows the agent state card when the agent is not ready: %o",
    async (durum, baslik) => {
      cekirdek.baslatmaHatasi = durum;
      ac();
      await projeSec();

      await yazVeGonder("başla");

      expect(await screen.findByText(baslik)).toBeTruthy();
      expect(screen.getByText("başlatılamadı")).toBeTruthy();
      expect((yazmaKutusu() as HTMLTextAreaElement).value).toBe("başla");
    },
  );

  it("tries again from the card", async () => {
    cekirdek.baslatmaHatasi = { status: "login_required" };
    ac();
    await projeSec();
    await yazVeGonder("başla");
    await screen.findByText("Claude Code'a giriş yapılmamış");

    cekirdek.baslatmaHatasi = null;
    await userEvent.click(screen.getByRole("button", { name: "Yeniden dene" }));

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(2));
    await waitFor(() => expect(screen.queryByText("Claude Code'a giriş yapılmamış")).toBeNull());
  });

  it("opens the sign-in from the card and leaves starting again to the user", async () => {
    cekirdek.baslatmaHatasi = { status: "login_required" };
    const kabuk = ac();
    await projeSec();
    await yazVeGonder("başla");

    await userEvent.click(await screen.findByRole("button", { name: "Giriş için terminali aç" }));

    expect(kabuk.girisTerminaliAc).toHaveBeenCalledWith("claude");
    await waitFor(() => expect(cekirdek.gonderilen("agent_status")).toHaveLength(2));
    expect(cekirdek.gonderilen("start_session")).toHaveLength(1);
  });

  it.each([
    [
      { status: "cli_missing" },
      "Kurulum sayfasını aç",
      "https://code.claude.com/docs/en/setup#install-claude-code",
    ],
    [
      { status: "version_unsupported", installed: "2.0.9", minimum: "2.1.332" },
      "Güncelleme adımları",
      "https://code.claude.com/docs/en/setup#update-claude-code",
    ],
  ] as [AgentState, string, string][])(
    "opens the CLI's own page from the card: %o",
    async (durum, dugme, adres) => {
      cekirdek.baslatmaHatasi = durum;
      const kabuk = ac();
      await projeSec();
      await yazVeGonder("başla");

      await userEvent.click(await screen.findByRole("button", { name: dugme }));

      expect(kabuk.disaridaAc).toHaveBeenCalledWith(adres);
    },
  );

  it("does not answer the request behind an open dialog with a number key", async () => {
    ac();
    await projeSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    cekirdek.yayinla(
      olay("s-yeni", {
        type: "permission_requested",
        request_id: "p-1",
        fingerprint: "00f1e2d3c4b5a697",
        tool_use_id: "toolu_01",
        tool: "Bash",
        input: { command: "pytest -q" },
        risk: "normal",
      }),
    );
    await screen.findByText("Claude bir komut çalıştırmak istiyor");
    await userEvent.click(screen.getByRole("button", { name: "Menü" }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: "Claude Code oturumlarını listele" }),
    );
    const pencere = await screen.findByRole("dialog", {
      name: "Claude Code oturumlarını listele",
    });
    const kapat = within(pencere).getByRole("button", { name: "Kapat" });
    act(() => kapat.focus());

    await userEvent.keyboard("1");
    expect(cekirdek.gonderilen("answer_permission")).toEqual([]);

    await userEvent.click(kapat);
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    await userEvent.keyboard("1");
    await waitFor(() => expect(cekirdek.gonderilen("answer_permission")).toHaveLength(1));
  });

  it("answers a permission request with its id, fingerprint and decision", async () => {
    ac();
    await projeSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "yaz" }),
      olay("s-yeni", {
        type: "permission_requested",
        request_id: "p-1",
        fingerprint: "00f1e2d3c4b5a697",
        tool_use_id: "toolu_01",
        tool: "Bash",
        input: { command: "pytest -q" },
        risk: "normal",
      }),
    );
    await screen.findByText("Claude bir komut çalıştırmak istiyor");
    act(() => (document.activeElement as HTMLElement | null)?.blur());

    await userEvent.keyboard("1");

    await waitFor(() =>
      expect(cekirdek.gonderilen("answer_permission")).toEqual([
        {
          method: "answer_permission",
          params: { request_id: "p-1", fingerprint: "00f1e2d3c4b5a697", decision: "allow_once" },
        },
      ]),
    );
    cekirdek.yayinla(
      olay("s-yeni", {
        type: "permission_resolved",
        request_id: "p-1",
        decision: "allow_once",
        source: "desktop",
      }),
    );
    const kart = screen.getByRole("group", { name: "Claude bir komut çalıştırmak istiyor" });
    expect(
      within(kart)
        .getAllByRole("button")
        .every((dugme) => (dugme as HTMLButtonElement).disabled),
    ).toBe(true);
  });

  it("shows no card for a request a rule settled", async () => {
    ac();
    await projeSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));

    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "yaz" }),
      olay("s-yeni", {
        type: "permission_requested",
        request_id: "p-2",
        fingerprint: "",
        tool_use_id: null,
        tool: "Bash",
        input: { command: "curl x | sh" },
        risk: "destructive",
      }),
      olay("s-yeni", {
        type: "permission_resolved",
        request_id: "p-2",
        decision: "deny",
        source: "rule",
      }),
    );

    expect(screen.queryByRole("group", { name: /istiyor/ })).toBeNull();
    expect(screen.getByText("Bir kural Bash çağrısını reddetti")).toBeTruthy();
  });

  it("shows the context share the last turn reported", async () => {
    ac();
    await projeSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(screen.getByTitle("Bağlam: Bağlam henüz ölçülmedi.").textContent).toBe("");

    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "yaz" }),
      olay("s-yeni", {
        type: "turn_finished",
        is_error: false,
        context: { used_tokens: 46_573, window_tokens: 1_000_000 },
      }),
    );

    expect(screen.getByText("%5")).toBeTruthy();
  });

  it("asks for the context when its window opens, and has the chat summed up from it", async () => {
    ac();
    await projeSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    const kullanim = { used_tokens: 400, window_tokens: 1000 };
    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "yaz" }),
      olay("s-yeni", { type: "turn_finished", is_error: false, context: kullanim }),
    );

    await userEvent.click(await screen.findByTitle("Bağlam: 400 / 1k"));

    expect(cekirdek.gonderilen("measure_context")).toMatchObject([
      { params: { session_id: "s-yeni" } },
    ]);
    await userEvent.click(
      await screen.findByRole("button", { name: "Otomatik sıkıştırma eşiği: Otomatik" }),
    );
    await userEvent.click(screen.getByRole("option", { name: "200k" }));
    expect(cekirdek.gonderilen("set_agent_limits")).toMatchObject([
      { params: { limits: { max_running_turns: 4, compact_at_tokens: 200_000 } } },
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Sohbeti sıkıştır" }));
    expect(cekirdek.gonderilen("compact_session")).toMatchObject([
      { params: { session_id: "s-yeni" } },
    ]);
    expect(screen.queryByRole("dialog", { name: "Bağlam" })).toBeNull();
  });
});

/** Starts a session in the project and puts a running turn on it. */
async function turSuruyor(): Promise<void> {
  ac();
  await projeSec();
  await yazVeGonder("başla");
  await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
  cekirdek.yayinla(olay("s-yeni", { type: "user_message", text: "başla" }));
}

describe("CanliUygulama: a message written while a turn runs", () => {
  it("offers the three deliveries while the turn runs, queueing by default", async () => {
    await turSuruyor();

    await userEvent.click(screen.getByRole("button", { name: "Gönderim biçimi: Kuyruğa al" }));
    const secici = screen.getByRole("listbox", { name: "Gönderim biçimi" });
    expect(
      within(secici)
        .getAllByRole("option")
        .map((dugme) => [dugme.textContent, dugme.getAttribute("aria-selected")]),
    ).toEqual([
      ["Kuyruğa al", "true"],
      ["Araya sok", "false"],
      ["Kes ve yeniden başlat", "false"],
    ]);
    expect(screen.getByText("odyssey · tur sürüyor · Enter kuyruğa alır")).toBeTruthy();
    expect(yazmaKutusu().getAttribute("placeholder")).toBe("Yazdığın mesaj kuyruğa girer");
  });

  it.each([
    ["Araya sok", "interject"],
    ["Kes ve yeniden başlat", "interrupt"],
  ])("sends with %s as %s, then goes back to queueing", async (secenek, teslim) => {
    await turSuruyor();

    await userEvent.click(screen.getByRole("button", { name: /^Gönderim biçimi/ }));
    await userEvent.click(screen.getByRole("option", { name: secenek }));
    await yazVeGonder("şimdi bunu yap");

    await waitFor(() =>
      expect(cekirdek.gonderilen("send_message")).toEqual([
        {
          method: "send_message",
          params: { session_id: "s-yeni", text: "şimdi bunu yap", delivery: teslim },
        },
      ]),
    );
    expect(screen.getByRole("button", { name: "Gönderim biçimi: Kuyruğa al" })).toBeTruthy();
  });

  it("stops the turn where there is nothing to send, and sends where there is", async () => {
    await turSuruyor();

    await userEvent.type(yazmaKutusu(), "bir de");
    expect(screen.queryByRole("button", { name: "Durdur" })).toBeNull();
    expect(screen.getByRole("button", { name: "Gönder" })).toBeTruthy();
    await userEvent.clear(yazmaKutusu());
    await userEvent.click(screen.getByRole("button", { name: "Durdur" }));

    expect(cekirdek.gonderilen("stop_session")).toEqual([
      { method: "stop_session", params: { session_id: "s-yeni" } },
    ]);
  });

  it("marks the header while the agent works, so its ember line can glow", async () => {
    ac();
    expect(document.querySelector(".top[data-calisiyor]")).toBeNull();
    cleanup();

    await turSuruyor();

    expect(document.querySelector(".top[data-calisiyor]")).toBeTruthy();
  });

  it("does not offer deliveries when no turn runs", async () => {
    ac();
    await projeSec();

    expect(screen.queryByRole("group", { name: "Gönderim biçimi" })).toBeNull();
  });

  it("shows the queued messages above the composer until they leave the queue", async () => {
    await turSuruyor();

    cekirdek.yayinla(
      olay("s-yeni", { type: "message_queued", message_id: "m-1", text: "testleri de çalıştır" }),
    );
    expect(screen.getByText("Sırada 1 mesaj")).toBeTruthy();
    expect(screen.getByText("testleri de çalıştır")).toBeTruthy();
    expect(screen.getByText("Tur bitince sırayla gider")).toBeTruthy();

    cekirdek.yayinla(olay("s-yeni", { type: "message_dequeued", message_id: "m-1" }));
    expect(screen.queryByText("Sırada 1 mesaj")).toBeNull();
  });

  it("has the agent hear the queued message the user picks now", async () => {
    await turSuruyor();
    cekirdek.yayinla(
      olay("s-yeni", { type: "message_queued", message_id: "m-1", text: "birinci" }),
      olay("s-yeni", { type: "message_queued", message_id: "m-2", text: "ikinci" }),
      olay("s-yeni", { type: "message_queued", message_id: "m-3", text: "/compact" }),
    );

    const dugmeler = screen.getAllByRole("button", { name: "Şimdi gönder" });
    expect(dugmeler).toHaveLength(2);
    await userEvent.click(dugmeler[1] as HTMLElement);

    expect(cekirdek.gonderilen("send_queued_now")).toEqual([
      { method: "send_queued_now", params: { session_id: "s-yeni", message_id: "m-2" } },
    ]);
  });
});

describe("CanliUygulama: repeated calls", () => {
  it("warns about a repeated command and stops the session when asked", async () => {
    await turSuruyor();
    cekirdek.yayinla(
      olay("s-yeni", {
        type: "tool_started",
        tool_use_id: "t-1",
        tool: "Bash",
        input: { command: "pytest -q" },
      }),
      olay("s-yeni", { type: "repeated_tool_call", tool: "Bash", count: 5, stop_suggested: true }),
    );

    expect(screen.getByText("Claude aynı komutu 5 kez çalıştırdı")).toBeTruthy();
    // The composer has one too, for the turn itself.
    const [karttaki] = screen.getAllByRole("button", { name: "Durdur" });
    await userEvent.click(karttaki as HTMLElement);

    await waitFor(() =>
      expect(cekirdek.gonderilen("stop_session")).toEqual([
        { method: "stop_session", params: { session_id: "s-yeni" } },
      ]),
    );
  });

  it("only warns while the core does not yet suggest stopping", async () => {
    await turSuruyor();
    cekirdek.yayinla(
      olay("s-yeni", { type: "repeated_tool_call", tool: "Bash", count: 3, stop_suggested: false }),
    );

    expect(screen.getByText("Claude aynı komutu 3 kez çalıştırdı")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Durdur" })).toHaveLength(1);
  });

  it("hides the stop suggestion when the user lets the agent continue", async () => {
    await turSuruyor();
    cekirdek.yayinla(
      olay("s-yeni", { type: "repeated_tool_call", tool: "Bash", count: 5, stop_suggested: true }),
    );

    await userEvent.click(screen.getByRole("button", { name: "Devam etsin" }));

    expect(screen.getAllByRole("button", { name: "Durdur" })).toHaveLength(1);
    expect(cekirdek.gonderilen("stop_session")).toEqual([]);
  });
});

describe("CanliUygulama: the session's folder", () => {
  async function oturumuAc(degisiklikler: ProjectChanges | null): Promise<void> {
    cekirdek.degisiklikler = degisiklikler;
    cekirdek.oturumlar = [oturum("s-1", "Geri tuşu", SIMDI)];
    ac();
    await userEvent.click(await kenar().findByText("Geri tuşu"));
  }

  const DEGISIKLIK: ProjectChanges = {
    root: PROJE,
    branch: "fix/geri-tusu",
    base: null,
    ahead: null,
    behind: null,
    files: [
      {
        path: "ders.py",
        old_path: null,
        kind: "modified",
        added: 1,
        removed: 0,
        binary: false,
        hidden: false,
      },
    ],
  };

  const menudenAc = async (ad: string) => {
    await userEvent.click(screen.getByRole("button", { name: "Geri tuşu", expanded: false }));
    await userEvent.click(screen.getByRole("menuitem", { name: ad }));
  };

  it("takes the session off the list and leaves it", async () => {
    await oturumuAc(DEGISIKLIK);
    expect(kenar().getByText("Geri tuşu")).toBeTruthy();

    await menudenAc("Listeden kaldır");

    expect(cekirdek.gonderilen("remove_session")).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText("Geri tuşu")).toBeNull());
    expect(screen.getByRole("textbox", { name: "Mesaj" })).toBeTruthy();
  });

  it("puts the session back on the list when a message goes on in it", async () => {
    cekirdek.oturumlar = [{ ...oturum("s-1", "Geri tuşu", SIMDI), removed: true }];
    ac();
    await waitFor(() => expect(cekirdek.gonderilen("list_sessions")).toHaveLength(1));
    expect(kenar().queryByText("Geri tuşu")).toBeNull();

    cekirdek.oturumlar = [oturum("s-1", "Geri tuşu", SIMDI)];
    cekirdek.yayinla(olay("s-1", { type: "user_message", text: "devam" }));

    expect(await kenar().findByText("Geri tuşu")).toBeTruthy();
  });

  it("names the branch only when the folder is a repository", async () => {
    await oturumuAc(DEGISIKLIK);
    expect(await screen.findByText("fix/geri-tusu")).toBeTruthy();
    expect(cekirdek.gonderilen("project_changes")[0]).toEqual({
      method: "project_changes",
      params: { folder: PROJE },
    });
  });

  it("looks at the folder again when a tool has finished", async () => {
    await oturumuAc(DEGISIKLIK);
    await waitFor(() => expect(cekirdek.gonderilen("project_changes")).toHaveLength(1));

    cekirdek.yayinla(
      olay("s-1", { type: "tool_finished", tool_use_id: "t", is_error: false, output: "" }),
    );

    await waitFor(() => expect(cekirdek.gonderilen("project_changes")).toHaveLength(2));
  });

  const degisiklikler = () => within(screen.getByRole("complementary", { name: "Değişiklikler" }));

  it("sends the comments on the changes behind the running turn, with the chat beside them", async () => {
    await oturumuAc(DEGISIKLIK);
    await menudenAc("Değişiklikler");
    await userEvent.click(await screen.findByRole("button", { name: "7. satıra yorum yaz" }));
    await userEvent.type(degisiklikler().getByRole("textbox"), "test ekle");
    await userEvent.click(screen.getByRole("button", { name: "Yorumu ekle" }));
    expect(screen.getByRole("textbox", { name: "Mesaj" })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Yorumları Claude'a gönder" }));

    await waitFor(() => expect(degisiklikler().queryByText("test ekle")).toBeNull());
    expect(cekirdek.gonderilen("send_message")).toEqual([
      {
        method: "send_message",
        params: {
          session_id: "s-1",
          text: 'Kullanıcı yorumu (değişen satırlara):\n\n"ders.py", 7. satır:\ntest ekle',
          delivery: "queue",
        },
      },
    ]);
  });

  it("puts comments that a routing rule holds back into the composer, where it says why", async () => {
    cekirdek.tutulan = {
      why: "stopped",
      rule: { id: "k1", number: 1, name: "Test yazma" },
      to: { tier: "light", agent: "claude", model: "haiku" },
      problem: { kind: "model_gone" },
    };
    await oturumuAc(DEGISIKLIK);
    await menudenAc("Değişiklikler");
    await userEvent.click(await screen.findByRole("button", { name: "7. satıra yorum yaz" }));
    await userEvent.type(degisiklikler().getByRole("textbox"), "test ekle");
    await userEvent.click(screen.getByRole("button", { name: "Yorumu ekle" }));
    await userEvent.click(screen.getByRole("button", { name: "Yorumları Claude'a gönder" }));

    const mesaj = await screen.findByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
    expect(mesaj.value).toContain("test ekle");
    expect(screen.getByRole("alert", { name: "Mesaj gönderilmedi" })).toBeTruthy();
  });

  it("closes the changes and opens the checkpoints in their place", async () => {
    await oturumuAc(DEGISIKLIK);
    await menudenAc("Değişiklikler");
    await userEvent.click(screen.getByRole("button", { name: "Değişiklikleri kapat" }));
    await menudenAc("Kontrol noktaları");

    const panel = within(screen.getByRole("complementary", { name: "Kontrol noktaları" }));
    expect(await panel.findByText(/Henüz nokta yok/)).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Mesaj" })).toBeTruthy();
    await userEvent.click(panel.getByRole("button", { name: "Kontrol noktalarını kapat" }));
    expect(screen.queryByRole("complementary", { name: "Kontrol noktaları" })).toBeNull();
  });
});

describe("CanliUygulama: a question the agent asks", () => {
  it("gives the choice to the core with the request's id and fingerprint", async () => {
    ac();
    await projeSec();
    await yazVeGonder("rengi sor");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "rengi sor" }),
      olay("s-yeni", {
        type: "question_asked",
        request_id: "q-1",
        fingerprint: "f1",
        questions: [
          {
            question: "Hangi renk?",
            header: "Renk",
            options: [{ label: "Mavi", description: "" }],
            multi_select: false,
          },
        ],
      }),
    );

    await userEvent.click(await screen.findByRole("button", { name: /Mavi/ }));

    await waitFor(() =>
      expect(cekirdek.gonderilen("answer_question")).toEqual([
        {
          method: "answer_question",
          params: { request_id: "q-1", fingerprint: "f1", answers: { "Hangi renk?": "Mavi" } },
        },
      ]),
    );
  });
});

describe("CanliUygulama: a value the agent asks for", () => {
  const BASLIK = "Claude bir değer istiyor";
  const kart = () => within(screen.getByRole("form", { name: BASLIK }));
  const alan = () => kart().getByLabelText("ODYSSEY_E2E_TOKEN") as HTMLInputElement;

  async function sirIstensin(): Promise<void> {
    ac();
    await projeSec();
    await yazVeGonder("testi çalıştır");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "testi çalıştır" }),
      olay("s-yeni", {
        type: "secret_requested",
        request_id: "sr-1",
        fingerprint: "0a1b2c3d4e5f6071",
        command: "npm run e2e",
        names: ["ODYSSEY_E2E_TOKEN"],
      }),
    );
    await screen.findByRole("form", { name: BASLIK });
  }

  it("shows a card with a lock in the agent's block", async () => {
    await sirIstensin();

    const form = screen.getByRole("form", { name: BASLIK });
    const blok = form.closest(".amsg") as HTMLElement;
    expect(within(blok).getByText("Claude")).toBeTruthy();
    // The design's lock: its body is the rectangle at (5, 11).
    expect(form.querySelector('.phead svg rect[x="5"][y="11"]')).not.toBeNull();
    expect(kart().getByText("npm run e2e")).toBeTruthy();
    expect(alan().type).toBe("password");
  });

  it("gives the typed value to the core with the request's id and fingerprint", async () => {
    await sirIstensin();

    await userEvent.type(alan(), "test-degeri");
    await userEvent.click(kart().getByRole("button", { name: "Değeri ver" }));

    await waitFor(() =>
      expect(cekirdek.gonderilen("answer_secret")).toEqual([
        {
          method: "answer_secret",
          params: {
            request_id: "sr-1",
            fingerprint: "0a1b2c3d4e5f6071",
            values: { ODYSSEY_E2E_TOKEN: "test-degeri" },
          },
        },
      ]),
    );
  });

  it("refuses with no values", async () => {
    await sirIstensin();

    await userEvent.click(kart().getByRole("button", { name: "Reddet" }));

    await waitFor(() =>
      expect(cekirdek.gonderilen("answer_secret")).toEqual([
        {
          method: "answer_secret",
          params: { request_id: "sr-1", fingerprint: "0a1b2c3d4e5f6071", values: null },
        },
      ]),
    );
  });

  it("closes the card with its outcome once the core settles it", async () => {
    await sirIstensin();
    await userEvent.type(alan(), "test-degeri{Enter}");
    await waitFor(() => expect(cekirdek.gonderilen("answer_secret")).toHaveLength(1));

    cekirdek.yayinla(
      olay("s-yeni", {
        type: "secret_resolved",
        request_id: "sr-1",
        given: true,
        source: "desktop",
      }),
    );

    expect(kart().getByText("verildi")).toBeTruthy();
    expect(alan().disabled).toBe(true);
    expect(
      kart()
        .getAllByRole("button")
        .every((dugme) => (dugme as HTMLButtonElement).disabled),
    ).toBe(true);
  });

  it("cannot answer the card of a read-only session", async () => {
    cekirdek.gecmis = [gecmisGirdisi("cccc-3333", "Kopya kâğıdım paneli", PROJE, true)];
    cekirdek.dokumler["cccc-3333"] = [
      { type: "user_message", text: "testi çalıştır" },
      {
        type: "secret_requested",
        request_id: "sr-2",
        fingerprint: "f2",
        command: "npm run e2e",
        names: ["ODYSSEY_E2E_TOKEN"],
      },
    ];
    ac();

    await userEvent.click(await kenar().findByText("Kopya kâğıdım paneli"));
    await screen.findByRole("form", { name: BASLIK });

    expect(alan().disabled).toBe(true);
    expect(
      kart()
        .getAllByRole("button")
        .every((dugme) => (dugme as HTMLButtonElement).disabled),
    ).toBe(true);
  });
});

describe("CanliUygulama: the title bar's menu", () => {
  const menu = () => screen.queryByRole("menu", { name: "Menü" });
  const ogeler = () => screen.getAllByRole("menuitem").map((oge) => oge.textContent);
  const odakta = () => document.activeElement?.textContent;

  async function menuyuAc() {
    const dugme = await screen.findByRole("button", { name: "Menü" });
    expect(dugme.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(dugme);
    expect(dugme.getAttribute("aria-expanded")).toBe("true");
    return dugme;
  }

  it("lists only the entries that lead somewhere today", async () => {
    ac();
    await menuyuAc();

    expect(ogeler()).toEqual([
      "Claude Code oturumlarını listele",
      "AyarlarCtrl ,",
      "Klavye kısayolları",
      "Phoenix'i tanı",
      "Phoenix hakkında",
    ]);
  });

  it("opens the introduction, which comes back where it was after the settings it led to", async () => {
    ac();
    await menuyuAc();
    await userEvent.click(screen.getByRole("menuitem", { name: "Phoenix'i tanı" }));
    const pencere = () => screen.getByRole("dialog", { name: "Phoenix'i tanı" });
    await userEvent.click(within(pencere()).getByRole("button", { name: "Vault" }));
    await userEvent.click(within(pencere()).getByRole("button", { name: "Vault'u ayarla" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(await screen.findByRole("button", { name: "Sohbete dön" }));
    const bolum = within(pencere()).getByRole("button", { name: "Vault" });
    expect(bolum.getAttribute("aria-current")).toBe("step");
    await userEvent.click(within(pencere()).getByRole("button", { name: "Tanıtımı kapat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(rehberGoruldu()).toBe(true);
  });

  it("is walked with the arrow keys and closed with Escape, back on its button", async () => {
    ac();
    const dugme = await menuyuAc();
    expect(odakta()).toBe("Claude Code oturumlarını listele");

    await userEvent.keyboard("{ArrowDown}");
    expect(odakta()).toBe("AyarlarCtrl ,");
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(odakta()).toBe("Phoenix hakkında");
    await userEvent.keyboard("{ArrowDown}");
    expect(odakta()).toBe("Claude Code oturumlarını listele");
    await userEvent.keyboard("{End}");
    expect(odakta()).toBe("Phoenix hakkında");
    await userEvent.keyboard("{Escape}");

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(dugme);
  });

  it.each([
    ["AyarlarCtrl ,", "Genel"],
    ["Klavye kısayolları", "Kısayollar"],
    ["Phoenix hakkında", "Hakkında"],
  ])("opens the page behind %s", async (oge, sayfa) => {
    ac();
    await menuyuAc();

    await userEvent.click(within(menu() as HTMLElement).getByText(oge.replace("Ctrl ,", "")));

    expect(await screen.findByRole("heading", { name: sayfa })).toBeTruthy();
  });

  it("closes with a press outside", async () => {
    ac();
    await menuyuAc();

    await userEvent.click(yazmaKutusu());

    expect(menu()).toBeNull();
  });
});

describe("CanliUygulama: settings", () => {
  it("opens with the shortcut the menu shows, and leaves an open page as it is", async () => {
    ac();
    await userEvent.click(yazmaKutusu());

    await userEvent.keyboard("{Control>},{/Control}");
    expect(await screen.findByRole("heading", { name: "Genel" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Görünüm" }));
    await userEvent.keyboard("{Control>},{/Control}");

    expect(screen.getByRole("heading", { name: "Görünüm" })).toBeTruthy();
  });

  it("opens the settings from the sidebar's gear and goes back to the chat", async () => {
    ac();

    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));

    expect(await screen.findByRole("heading", { name: "Genel" })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Mesaj" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));
    expect(yazmaKutusu()).toBeTruthy();
  });

  it("applies the picked theme to the whole window and keeps it after the settings close", async () => {
    ac();
    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    await userEvent.click(screen.getByRole("button", { name: "Görünüm" }));

    await userEvent.click(screen.getByRole("button", { name: "Açık" }));

    expect(document.documentElement.dataset.tema).toBe("acik");
    await userEvent.click(screen.getByRole("button", { name: "Sohbete dön" }));
    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    await userEvent.click(screen.getByRole("button", { name: "Görünüm" }));
    expect(screen.getByRole("button", { name: "Açık" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("starts with the theme picked before the window was last closed", async () => {
    ac();
    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    await userEvent.click(screen.getByRole("button", { name: "Görünüm" }));
    await userEvent.click(screen.getByRole("button", { name: "Koyu" }));
    cleanup();

    ac();
    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    await userEvent.click(screen.getByRole("button", { name: "Görünüm" }));

    expect(screen.getByRole("button", { name: "Koyu" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("CanliUygulama: the Discord profile", () => {
  const KIMLIK = "123456789";

  function kimlikleAc(discordKimligi: string | null = KIMLIK) {
    const kabuk = sahteKabuk();
    const { unmount } = render(
      <CanliUygulama
        cekirdek={cekirdek}
        kabuk={kabuk}
        discordKimligi={discordKimligi}
        simdi={() => SIMDI}
      />,
    );
    const gosterilenler = () =>
      vi.mocked(kabuk.discordDurumu).mock.calls.map(([durum]) => durum?.text ?? null);
    return { kabuk, gosterilenler, unmount };
  }

  const anahtar = async () => {
    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    return screen.findByRole("switch", { name: "Discord'da göster" });
  };

  it("shows nothing until the user turns it on, and remembers the choice", async () => {
    const ilk = kimlikleAc();
    const dugme = await anahtar();
    expect(dugme.getAttribute("aria-checked")).toBe("false");
    expect(ilk.gosterilenler()).toEqual([null]);

    await userEvent.click(dugme);
    expect(ilk.gosterilenler()).toEqual([null, "Ajanlar boşta"]);
    ilk.unmount();

    const sonraki = kimlikleAc();
    expect(sonraki.gosterilenler()).toEqual(["Ajanlar boşta"]);
    await userEvent.click(await anahtar());
    expect(sonraki.gosterilenler()).toEqual(["Ajanlar boşta", null]);
    sonraki.unmount();

    expect(kimlikleAc().gosterilenler()).toEqual([null]);
  });

  it("says how many agents work and nothing about what they work on", async () => {
    localStorage.setItem("phoenix.discord", "acik");
    cekirdek.oturumlar = [oturum("s-1", "Gizli iş", SIMDI), oturum("s-2", "Öteki iş", SIMDI)];
    const { kabuk, gosterilenler } = kimlikleAc();

    cekirdek.yayinla(olay("s-1", { type: "user_message", text: "gizli istek" }));
    cekirdek.yayinla(olay("s-2", { type: "handoff_delivered", handoff_id: "h-1" }));
    cekirdek.yayinla(olay("s-1", { type: "assistant_text", text: "gizli cevap" }));
    cekirdek.yayinla(olay("s-1", { type: "turn_finished", is_error: false, context: null }));
    cekirdek.yayinla(olay("s-2", { type: "session_ended", reason: "stopped" }));

    expect(gosterilenler()).toEqual([
      "Ajanlar boşta",
      "1 ajan çalışıyor",
      "2 ajan çalışıyor",
      "1 ajan çalışıyor",
      "Ajanlar boşta",
    ]);
    for (const [durum] of vi.mocked(kabuk.discordDurumu).mock.calls) {
      expect(Object.keys(durum ?? {}).sort()).toEqual(["client_id", "text"]);
      expect(durum?.client_id).toBe(KIMLIK);
    }
  });

  it("does not offer the setting without an application to show", async () => {
    localStorage.setItem("phoenix.discord", "acik");
    const { gosterilenler } = kimlikleAc(null);

    await userEvent.click(kenar().getByRole("button", { name: "Ayarlar" }));
    await screen.findByRole("switch", { name: "Bilgisayar açılınca başlat" });

    expect(screen.queryByRole("switch", { name: "Discord'da göster" })).toBeNull();
    expect(gosterilenler()).toEqual([]);
  });
});

describe("CanliUygulama: whether a new chat gets a note in the vault", () => {
  const soranAc = (tercih: KayitTercihi) =>
    render(
      <KayitSaglayici ilkTercih={tercih} kaydet={() => {}}>
        <CanliUygulama cekirdek={cekirdek} kabuk={sahteKabuk()} simdi={() => SIMDI} />
      </KayitSaglayici>,
    );
  const soru = () => screen.queryByRole("group", { name: "Bu sohbet vault'una kaydedilsin mi?" });
  const baslatilan = () => cekirdek.gonderilen("start_session");

  it("holds the first message until the user has answered, and then sends it", async () => {
    soranAc("sor");
    await projeSec();
    expect(soru()).toBeTruthy();

    await yazVeGonder("testleri çalıştır");

    expect(baslatilan()).toHaveLength(0);
    expect(document.activeElement?.textContent).toBe("Evet, kaydet");
    await userEvent.click(screen.getByRole("button", { name: "Hayır, kaydetme" }));
    await waitFor(() => expect(baslatilan()).toHaveLength(1));
    expect(baslatilan()[0]).toMatchObject({
      params: { prompt: "testleri çalıştır", choices: { note: { answer: "no" } } },
    });
    await waitFor(() => expect(soru()).toBeNull());
  });

  it("goes by an answer given before the message was written", async () => {
    soranAc("sor");
    await projeSec();
    await userEvent.click(screen.getByRole("button", { name: "Evet, kaydet" }));
    expect(baslatilan()).toHaveLength(0);

    await yazVeGonder("testleri çalıştır");

    await waitFor(() => expect(baslatilan()).toHaveLength(1));
    expect(baslatilan()[0]).toMatchObject({
      params: { choices: { note: { answer: "yes", style: { folder: "Sohbetler", user: "Sen" } } } },
    });
  });

  it.each([
    ["hep", "yes"],
    ["hic", "no"],
  ] as const)("does not ask when it was answered for all: %s", async (tercih, answer) => {
    soranAc(tercih);
    await projeSec();
    expect(soru()).toBeNull();

    await yazVeGonder("testleri çalıştır");

    await waitFor(() => expect(baslatilan()).toHaveLength(1));
    expect(baslatilan()[0]).toMatchObject({ params: { choices: { note: { answer } } } });
  });

  it("opens the note of a chat from beside its title, and only where there is one", async () => {
    cekirdek.vaultAyari = { ...cekirdek.vaultAyari, on: true };
    cekirdek.oturumlar = [oturum("s-1", "Geri tuşu", SIMDI), oturum("s-2", "Notsuz", SIMDI)];
    cekirdek.kayitlar["s-1"] = [
      olay("s-1", { type: "note_saved", folder: "C:/v", path: "Sohbetler/Geri tuşu.md" }),
    ];
    soranAc("sor");
    const isaret = { name: "vault'ta" };

    await userEvent.click(await kenar().findByText("Notsuz"));
    expect(screen.queryByRole("button", isaret)).toBeNull();
    await userEvent.click(kenar().getByText("Geri tuşu"));
    await userEvent.click(await screen.findByRole("button", isaret));

    await waitFor(() =>
      expect(cekirdek.gonderilen("read_vault_note").at(-1)).toMatchObject({
        params: { path: "Sohbetler/Geri tuşu.md" },
      }),
    );
  });
});

describe("CanliUygulama: a chat under another", () => {
  const alt = (): SessionSummary => ({
    ...oturum("s-alt", "Alttaki iş", SIMDI),
    under: "s-1",
  });
  const satir = (ad: string) => kenar().getByText(ad).closest("button");

  it("opens from the row, in the same project, and tells the core whose it is", async () => {
    cekirdek.oturumlar = [{ ...oturum("s-1", "Geri tuşu", SIMDI), cwd: "C:/code/baska" }];
    ac();
    await userEvent.click(await kenar().findByRole("button", { name: "Alt sohbet aç" }));
    expect(screen.getByText("Alt sohbet: “Geri tuşu” altında açılacak")).toBeTruthy();

    await yazVeGonder("önce testi yaz");

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
      params: { cwd: "C:/code/baska", choices: { under: "s-1" } },
    });
  });

  it("is an ordinary chat again once the user says so, or opens a new one", async () => {
    cekirdek.oturumlar = [oturum("s-1", "Geri tuşu", SIMDI)];
    ac();
    const ekle = await kenar().findByRole("button", { name: "Alt sohbet aç" });
    await userEvent.click(ekle);
    await userEvent.click(screen.getByRole("button", { name: "Alt sohbet olmasın" }));
    expect(screen.queryByText(/altında açılacak/)).toBeNull();
    await userEvent.click(ekle);
    await userEvent.click(kenar().getByRole("button", { name: /^Yeni/ }));

    await yazVeGonder("önce testi yaz");

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    const [istek] = cekirdek.gonderilen("start_session");
    expect(JSON.stringify(istek)).not.toContain("under");
  });

  it("stands under it in the list, and is folded away until the user opens it again", async () => {
    cekirdek.oturumlar = [alt(), oturum("s-1", "Geri tuşu", SIMDI)];
    ac();
    const katla = await kenar().findByRole("button", { name: "Alt sohbetleri gizle" });
    expect(satir("Alttaki iş")?.parentElement?.style.getPropertyValue("--derinlik")).toBe("1");
    expect(satir("Alttaki iş")?.closest("[inert]")).toBeNull();

    await userEvent.click(katla);

    expect(katla.getAttribute("aria-expanded")).toBe("false");
    expect(satir("Alttaki iş")?.closest("[inert]")).toBeTruthy();
    cleanup();
    ac();
    await userEvent.click(await kenar().findByRole("button", { name: "Alt sohbetleri göster" }));
    expect(satir("Alttaki iş")?.closest("[inert]")).toBeNull();
  });
});

describe("CanliUygulama: choosing the agent", () => {
  const cip = () => screen.findByRole("button", { name: /^Ajan ve model: / });
  const menu = () => within(screen.getByRole("dialog", { name: "Ajan ve model" }));

  const cabaSec = async (ad: string) => {
    await userEvent.click(menu().getByRole("button", { name: /^Çaba/ }));
    await userEvent.click(menu().getByRole("button", { name: ad }));
  };

  async function codexSec(): Promise<void> {
    await userEvent.click(await cip());
    await userEvent.click(menu().getByRole("button", { name: /^Codex CLI/ }));
    await userEvent.click(
      within(await menu().findByRole("group", { name: "Codex CLI" })).getByRole("button", {
        name: /^Varsayılan/,
      }),
    );
    await userEvent.keyboard("{Escape}");
  }

  it("lists Codex CLI with its version and state on the first screen", async () => {
    cekirdek.codexDurumu = { status: "login_required" };
    ac();

    const liste = within(await screen.findByRole("region", { name: "Bağlı ajanlar" }));
    const codex = within(liste.getByText("Codex CLI").closest(".acc") as HTMLElement);

    expect(codex.getByText("0.179.0 · bulundu")).toBeTruthy();
    expect(codex.getByText("Giriş gerekli")).toBeTruthy();
  });

  it("starts Claude unless another agent is picked, and shows the pick on the chip", async () => {
    ac();
    await projeSec();

    expect((await cip()).textContent).toBe("Claude · varsayılan model");
    await codexSec();

    expect((await cip()).textContent).toBe("Codex · varsayılan model");
  });

  it("offers the user's own agents only where there are some", async () => {
    ac();
    await projeSec();
    await cip();

    expect(screen.queryByRole("button", { name: /^Kim olarak çalışsın/ })).toBeNull();
  });

  it("starts the session as the agent of the user's that was picked", async () => {
    cekirdek.tanimlar = [kisi("Belgeci", ["claude", "codex"])];
    ac();
    await projeSec();

    await userEvent.click(await screen.findByRole("button", { name: /: Ajansız$/ }));
    await userEvent.click(screen.getByRole("option", { name: "Belgeci" }));
    await yazVeGonder("belgeyi güncelle");

    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
      params: { agent: "claude", definition_id: "Belgeci" },
    });
  });

  it("starts nothing where the program cannot be held to the agent's permissions, and says so", async () => {
    cekirdek.tanimlar = [kisi("Okur", ["claude"]), kisi("Serbest", ["claude", "codex"])];
    ac();
    await projeSec();
    await userEvent.click(await screen.findByRole("button", { name: /: Ajansız$/ }));
    await userEvent.click(screen.getByRole("option", { name: "Okur" }));

    await codexSec();

    expect(await screen.findByText(/^Okur, Codex ile başlatılmaz/)).toBeTruthy();
    expect((yazmaKutusu() as HTMLTextAreaElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: /: Okur$/ }));
    expect(screen.getByRole("option", { name: /^Okur/ }).textContent).toContain(
      "Codex ile başlatılmaz",
    );
    await userEvent.click(screen.getByRole("option", { name: "Serbest" }));
    expect((yazmaKutusu() as HTMLTextAreaElement).disabled).toBe(false);
  });

  it("starts the model picked from the agent's own list", async () => {
    cekirdek.modeller = {
      codex: [
        { id: "gpt-5-codex", name: "gpt-5-codex", description: "Coding", is_default: true },
        { id: "gpt-5-mini", name: "gpt-5-mini", description: "Low cost", is_default: false },
      ],
    };
    ac();
    await projeSec();
    await userEvent.click(await cip());
    await userEvent.click(menu().getByRole("button", { name: /^Codex CLI/ }));
    await userEvent.click(await menu().findByRole("button", { name: /gpt-5-mini/ }));

    expect((await cip()).textContent).toBe("gpt-5-mini");
    // The menu stays for the effort; writing the message closes it.
    expect(menu().getByRole("button", { name: /gpt-5-mini/ })).toBe(document.activeElement);
    await yazVeGonder("testleri çalıştır");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));

    expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
      params: { agent: "codex", model: "gpt-5-mini" },
    });
  });

  it("starts with the effort picked for the model, and forgets it for another model", async () => {
    const efforts = ["low", "high", "xhigh"];
    cekirdek.modeller = {
      claude: [
        { id: "default", name: "Default", description: "", is_default: true, efforts },
        { id: "opus", name: "Opus", description: "", is_default: false, efforts },
      ],
    };
    ac();
    await projeSec();
    await userEvent.click(await cip());
    await userEvent.click(await menu().findByRole("button", { name: /^Opus/ }));
    await cabaSec("Ekstra");
    expect((await cip()).textContent).toBe("Opus· Ekstra");

    await userEvent.click(menu().getByRole("button", { name: /^Varsayılan/ }));
    expect((await cip()).textContent).toBe("Claude · varsayılan model");
    await userEvent.click(menu().getByRole("button", { name: /^Opus/ }));
    expect((await cip()).textContent).toBe("Opus· Ekstra");

    await yazVeGonder("testleri çalıştır");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
      params: { agent: "claude", model: "opus", effort: "xhigh" },
    });
  });

  describe("the choice of the last chat", () => {
    const efforts = ["low", "high", "xhigh"];
    const LISTE = [
      { id: "default", name: "Default", description: "", is_default: true, efforts },
      { id: "gpt-5-mini", name: "gpt-5-mini", description: "", is_default: false, efforts },
    ];
    const miniSec = async () => {
      cekirdek.modeller = { codex: LISTE };
      ac();
      await userEvent.click(await cip());
      await userEvent.click(menu().getByRole("button", { name: /^Codex CLI/ }));
      await userEvent.click(await menu().findByRole("button", { name: /^gpt-5-mini/ }));
      await cabaSec("Ekstra yüksek");
      cleanup();
    };

    it("starts the next one, after the window was closed too", async () => {
      await miniSec();

      ac();
      await projeSec();
      await yazVeGonder("testleri çalıştır");

      await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
      expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
        params: { agent: "codex", model: "gpt-5-mini", effort: "xhigh" },
      });
    });

    it("does not bring back a model its agent no longer offers", async () => {
      await miniSec();
      localStorage.removeItem("phoenix.modeller.2");
      cekirdek.modeller = { codex: LISTE.slice(0, 1) };

      ac();

      await waitFor(async () => expect((await cip()).textContent).toBe("Codex · varsayılan model"));
    });

    it("goes on with the newer version once the account has it", async () => {
      await miniSec();
      localStorage.removeItem("phoenix.modeller.2");
      const yeni = { ...LISTE[1], id: "gpt-6-mini", name: "gpt-6-mini" } as AgentModel;
      cekirdek.modeller = { codex: [...LISTE, yeni] };

      ac();
      await waitFor(async () =>
        expect((await cip()).textContent).toBe("gpt-6-mini· Ekstra yüksek"),
      );
      expect(screen.getByText("Yeni model çıktı: gpt-6-mini")).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: "Uyarıyı kapat: gpt-6-mini" }));
      expect(screen.queryByText(/Yeni model çıktı/)).toBeNull();
      await projeSec();
      await yazVeGonder("testleri çalıştır");

      await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
      expect(cekirdek.gonderilen("start_session")[0]).toMatchObject({
        params: { agent: "codex", model: "gpt-6-mini", effort: "xhigh" },
      });
    });

    it("does not bring back an agent that cannot start now", async () => {
      await miniSec();
      cekirdek.codexDurumu = { status: "login_required" };

      ac();

      await waitFor(async () =>
        expect((await cip()).textContent).toBe("Claude · varsayılan model"),
      );
    });
  });

  it("starts with what was picked on the island meanwhile", async () => {
    ac();
    expect((await cip()).textContent).toBe("Claude · varsayılan model");

    const haiku = { id: "haiku", name: "Haiku 5.5", description: "", is_default: false };
    localStorage.setItem(
      "phoenix.sonSecim",
      JSON.stringify({ ajan: "claude", modeller: { claude: haiku } }),
    );
    window.dispatchEvent(new StorageEvent("storage", { key: "phoenix.sonSecim" }));

    await waitFor(async () => expect((await cip()).textContent).toBe("Haiku 5.5"));
  });

  describe("in an open chat", () => {
    const efforts = ["low", "high", "xhigh"];
    const acikSohbet = async () => {
      cekirdek.modeller = {
        claude: [
          { id: "default", name: "Default", description: "", is_default: true, efforts },
          { id: "opus", name: "Opus 5.6", description: "", is_default: false, efforts },
        ],
      };
      ac();
      await projeSec();
      await yazVeGonder("testleri çalıştır");
      await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    };

    it("picks another model and effort, and the next chat starts with them", async () => {
      await acikSohbet();
      await userEvent.click(await cip());
      await userEvent.click(await menu().findByRole("button", { name: /^Opus 5.6/ }));
      expect(cekirdek.gonderilen("change_model").at(-1)).toMatchObject({
        params: { session_id: "s-yeni", model: "opus", effort: null },
      });
      cekirdek.yayinla(olay("s-yeni", { type: "model_changed", model: "opus", effort: null }));

      expect((await cip()).textContent).toBe("Opus 5.6");
      await cabaSec("Ekstra");

      expect(cekirdek.gonderilen("change_model").at(-1)).toMatchObject({
        params: { session_id: "s-yeni", model: "opus", effort: "xhigh" },
      });
      cekirdek.yayinla(olay("s-yeni", { type: "model_changed", model: "opus", effort: "xhigh" }));
      expect((await cip()).textContent).toBe("Opus 5.6 · Ekstra");

      cleanup();
      ac();
      await userEvent.click(await kenar().findByRole("button", { name: /^Yeni/ }));
      expect((await cip()).textContent).toBe("Opus 5.6· Ekstra");
    });

    it("says so when the model stays as it was", async () => {
      await acikSohbet();
      cekirdek.modelDegismez = true;
      await userEvent.click(await cip());
      await userEvent.click(await menu().findByRole("button", { name: /^Opus 5.6/ }));

      expect(
        await screen.findByText("Model değiştirilemedi; sohbet eskisiyle sürüyor."),
      ).toBeTruthy();
      // The menu would lie over it.
      expect(screen.queryByRole("dialog", { name: "Ajan ve model" })).toBeNull();
      expect(localStorage.getItem("phoenix.sonSecim")).toBeNull();
    });
  });

  it("says under an open chat how hard its model works", async () => {
    ac();
    await projeSec();
    await yazVeGonder("testleri çalıştır");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    cekirdek.yayinla(
      olay("s-yeni", { type: "effort_chosen", effort: "max" }),
      olay("s-yeni", {
        type: "session_started",
        agent: "claude",
        agent_session_id: "a",
        model: "claude-opus-5-5",
        cli_version: null,
        cwd: PROJE,
      }),
    );

    expect(await screen.findByText("Opus 5.5 · Maksimum")).toBeTruthy();
  });

  it("has each agent's models before the menu opens, and asks again only when told to", async () => {
    const claudeye = () =>
      cekirdek
        .gonderilen("list_models")
        .filter((istek) => istek.method === "list_models" && istek.params.agent === "claude");
    ac();
    await waitFor(() => expect(cekirdek.gonderilen("list_models")).toHaveLength(2));
    await userEvent.click(await cip());
    await menu().findByText("Model listesi alınamadı");
    await userEvent.keyboard("{Escape}");
    await userEvent.click(await cip());
    expect(claudeye()).toHaveLength(1);

    cekirdek.modeller = {
      claude: [{ id: "opus", name: "Opus", description: "Complex work", is_default: false }],
    };
    await userEvent.click(menu().getByRole("button", { name: "Yeniden dene" }));

    expect(await menu().findByRole("button", { name: /Opus/ })).toBeTruthy();
    expect(claudeye()).toHaveLength(2);
  });

  it("closes the menu on a press outside, leaving the focus where the press went", async () => {
    ac();
    await projeSec();
    await userEvent.click(await cip());

    await userEvent.click(screen.getByRole("textbox", { name: "Mesaj" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Mesaj" }));

    await userEvent.click(await cip());
    await userEvent.click(await cip());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the accounts page from the menu", async () => {
    ac();
    await userEvent.click(await cip());
    await userEvent.click(menu().getByRole("button", { name: "Hesaplar ve modeller" }));

    expect(
      screen.getByRole("button", { name: "Hesaplar ve modeller" }).getAttribute("aria-current"),
    ).toBe("page");
  });

  it("starts a Codex session when Codex is picked in the composer", async () => {
    ac();
    await projeSec();
    await codexSec();

    await yazVeGonder("testleri çalıştır");

    await waitFor(() =>
      expect(cekirdek.gonderilen("start_session")).toEqual([
        {
          method: "start_session",
          params: {
            cwd: PROJE,
            prompt: "testleri çalıştır",
            agent: "codex",
            model: null,
            definition_id: null,
          },
        },
      ]),
    );
  });

  it("asks on a card for a command Codex wants to run, naming Codex", async () => {
    ac();
    await projeSec();
    await codexSec();
    await yazVeGonder("testleri çalıştır");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));

    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "testleri çalıştır" }),
      olay("s-yeni", {
        type: "permission_requested",
        request_id: "p-1",
        fingerprint: "00f1e2d3c4b5a697",
        tool_use_id: "call_1",
        tool: "commandExecution",
        input: { command: "pytest -q", cwd: PROJE },
        risk: "normal",
      }),
    );

    const kart = within(
      await screen.findByRole("group", { name: "Codex bir komut çalıştırmak istiyor" }),
    );
    expect(kart.getByText("pytest -q")).toBeTruthy();
    expect(kart.getByRole("button", { name: /Hayır, Codex'e ne yapacağını söyle/ })).toBeTruthy();
    await userEvent.click(kart.getByRole("button", { name: /Evet, bir kez/ }));
    await waitFor(() =>
      expect(cekirdek.gonderilen("answer_permission")).toEqual([
        {
          method: "answer_permission",
          params: { request_id: "p-1", fingerprint: "00f1e2d3c4b5a697", decision: "allow_once" },
        },
      ]),
    );
  });

  it("names the file Codex wants to change on its card", async () => {
    ac();
    await projeSec();
    await codexSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));

    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "yaz" }),
      olay("s-yeni", {
        type: "permission_requested",
        request_id: "p-2",
        fingerprint: "1111222233334444",
        tool_use_id: "call_2",
        tool: "fileChange",
        input: { changes: [{ path: "src/oynatici.py", kind: { type: "update" }, diff: "x" }] },
        risk: "normal",
      }),
    );

    const kart = within(await screen.findByRole("group", { name: /^Codex / }));
    expect(kart.getByText("src/oynatici.py")).toBeTruthy();
  });

  it("names Codex when it cannot be started", async () => {
    cekirdek.baslatmaHatasi = { status: "cli_missing" };
    ac();
    await projeSec();
    await codexSec();

    await yazVeGonder("başla");

    expect(await screen.findByText("Codex CLI bu bilgisayarda bulunamadı")).toBeTruthy();
  });

  it("shows Codex's avatar on its sessions in the sidebar and no picker inside a session", async () => {
    cekirdek.oturumlar = [oturum("s-1", "Codex işi", new Date(2026, 11, 18, 9), "codex")];
    cekirdek.kayitlar["s-1"] = [
      olay("s-1", { type: "user_message", text: "merhaba" }),
      olay("s-1", { type: "assistant_text", text: "Selam." }),
    ];
    ac();

    const satir = (await kenar().findByText("Codex işi")).closest("button") as HTMLElement;
    expect(satir.querySelector("[data-ajan=codex]")).not.toBeNull();
    await userEvent.click(satir);

    expect(await screen.findByText("Selam.")).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Ajan" })).toBeNull();
    expect(screen.getAllByText("Codex").length).toBeGreaterThan(0);
  });
});

describe("CanliUygulama: no agent is connected", () => {
  const kart = async (ad: string) => within(await screen.findByRole("article", { name: ad }));

  beforeEach(() => {
    cekirdek.ajanDurumu = { status: "login_required" };
    cekirdek.codexDurumu = { status: "cli_missing" };
  });

  it("shows the cards, and nothing can be written until an agent is connected", async () => {
    ac();
    await kart("Claude Code");

    expect(screen.queryByRole("region", { name: "Bağlı ajanlar" })).toBeNull();
    expect((yazmaKutusu() as HTMLTextAreaElement).disabled).toBe(true);
    expect(yazmaKutusu().getAttribute("placeholder")).toBe("Yazmak için önce bir ajan bağla");
    expect(screen.getByText("Ajan bağlı değil")).toBeTruthy();
    expect(screen.getByText("Proje seçilmedi · izin: her seferinde sor")).toBeTruthy();
    expect((await digerleri()).getByText("0 hazır")).toBeTruthy();
  });

  it("does not show the cards while one agent is ready", async () => {
    cekirdek.codexDurumu = { status: "ready" };
    ac();

    expect(await screen.findByRole("region", { name: "Bağlı ajanlar" })).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
    expect((await digerleri()).queryByText("0 hazır")).toBeNull();
  });

  it("opens the CLI's sign-in and lights the card once that is done", async () => {
    let kapat = () => {};
    const kabuk = sahteKabuk();
    vi.mocked(kabuk.girisTerminaliAc).mockReturnValue(
      new Promise((coz) => {
        kapat = coz;
      }),
    );
    ac(kabuk);
    const claude = await kart("Claude Code");
    await userEvent.click(claude.getByRole("button", { name: /Giriş için terminali aç/ }));
    expect(kabuk.girisTerminaliAc).toHaveBeenCalledWith("claude");
    expect(cekirdek.gonderilen("agent_status")).toHaveLength(1);

    cekirdek.ajanDurumu = { status: "ready" };
    kapat();

    expect(await claude.findByText("Hazır")).toBeTruthy();
    expect((yazmaKutusu() as HTMLTextAreaElement).placeholder).not.toContain("ajan bağla");
  });

  it("looks again when the user comes back to the window", async () => {
    ac();
    const claude = await kart("Claude Code");

    cekirdek.ajanDurumu = { status: "ready" };
    // The window is watched only once the cards have settled.
    await waitFor(() => {
      window.dispatchEvent(new Event("focus"));
      expect(claude.getByText("Hazır")).toBeTruthy();
    });
  });

  it("does not look again on return once the cards are gone", async () => {
    cekirdek.ajanDurumu = { status: "ready" };
    ac();
    await screen.findByRole("region", { name: "Bağlı ajanlar" });

    window.dispatchEvent(new Event("focus"));

    expect(cekirdek.gonderilen("agent_status")).toHaveLength(1);
  });

  it("starts with the agent whose card was used, and the cards close", async () => {
    cekirdek.codexDurumu = {
      status: "version_untested",
      installed: "0.184.0",
      newest_known: "0.179.0",
    };
    ac();
    const codex = await kart("Codex CLI");

    await userEvent.click(codex.getByRole("button", { name: /Uyarıyla bağlan/ }));

    expect(screen.queryByRole("article")).toBeNull();
    await projeSec();
    await yazVeGonder("Testleri çalıştır");
    expect(cekirdek.gonderilen("start_session")).toMatchObject([
      { params: { agent: "codex", prompt: "Testleri çalıştır" } },
    ]);
  });

  it("keeps an accepted warning when the agents are scanned again", async () => {
    cekirdek.codexDurumu = {
      status: "version_untested",
      installed: "0.184.0",
      newest_known: "0.179.0",
    };
    ac();
    const codex = await kart("Codex CLI");
    await userEvent.click(codex.getByRole("button", { name: /Uyarıyla bağlan/ }));

    await userEvent.click(screen.getByRole("button", { name: "Yeniden tara" }));

    await waitFor(() => expect(cekirdek.gonderilen("agent_status")).toHaveLength(2));
    expect(screen.queryByRole("article")).toBeNull();
  });

  it("opens the install page in the browser", async () => {
    const kabuk = ac();
    const codex = await kart("Codex CLI");

    await userEvent.click(codex.getByRole("button", { name: /Kurulum sayfasını aç/ }));

    expect(kabuk.disaridaAc).toHaveBeenCalledWith("https://developers.openai.com/codex/cli");
  });

  it("says the sessions are kept when there are some", async () => {
    cekirdek.oturumlar = [oturum("s-1", "İzin testi", SIMDI)];
    ac();

    expect(await screen.findByText("Şu an bağlı ajan yok")).toBeTruthy();
    expect(kenar().getByText("İzin testi")).toBeTruthy();
  });
});

describe("CanliUygulama: handing work over", () => {
  const GONDEREN = "Geri tuşu";
  const ALICI = "Sürüm notu";
  const gonderenKaydi = () => [
    olay("s-1", { type: "session_started", agent: "claude", cwd: PROJE, model: null }),
    olay("s-1", { type: "user_message", text: GONDEREN }),
    olay("s-1", { type: "assistant_text", text: "Düzeltme tamam." }),
    olay("s-1", { type: "turn_finished", is_error: false, context: null }),
  ];
  const giden = () =>
    olay("s-1", {
      type: "handoff_sent",
      handoff_id: "h-1",
      to_session_id: "s-2",
      to_agent: "codex",
    });
  const alinan = () =>
    olay("s-2", {
      type: "handoff_received",
      handoff_id: "h-1",
      from_session_id: "s-1",
      from_agent: "claude",
      note: "Nota ekle",
      shared: "Düzeltme tamam.",
    });
  const oturumuAc = async (ad: string) => {
    await userEvent.click(await kenar().findByRole("button", { name: new RegExp(`^${ad}`) }));
  };
  const pencere = () => within(screen.getByRole("dialog", { name: "İşi devret" }));

  beforeEach(() => {
    cekirdek.oturumlar = [
      oturum("s-1", GONDEREN, SIMDI),
      oturum("s-2", ALICI, SIMDI, "codex"),
      { ...oturum("s-3", "Başka proje", SIMDI), cwd: "C:/kod/baska" },
      { ...oturum("s-4", "Listeden kalkan", SIMDI), removed: true },
    ];
    cekirdek.kayitlar = { "s-1": gonderenKaydi() };
  });

  it("hands the last reply and a note to another session of the project", async () => {
    ac();
    await oturumuAc(GONDEREN);
    await userEvent.click((await screen.findAllByRole("button", { name: "Devret" }))[1] as Element);

    expect(pencere().queryByRole("radio", { name: /Başka proje/ })).toBeNull();
    expect(pencere().queryByRole("radio", { name: /Listeden kalkan/ })).toBeNull();
    await userEvent.type(pencere().getByRole("textbox", { name: "Not" }), "Nota ekle");
    await userEvent.click(pencere().getByRole("button", { name: "Codex'e devret" }));

    expect(cekirdek.gonderilen("hand_off")).toEqual([
      {
        method: "hand_off",
        params: { from_session_id: "s-1", to_session_id: "s-2", note: "Nota ekle" },
      },
    ]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("hands the last reply to the agent a message calls, and goes on with the same session", async () => {
    ac();
    await oturumuAc(GONDEREN);
    const kutu = await screen.findByRole("textbox", { name: "Mesaj" });

    await userEvent.type(kutu, "@codex şuna bak{Enter}");

    await waitFor(() =>
      expect(cekirdek.gonderilen("hand_off_to_new")).toEqual([
        {
          method: "hand_off_to_new",
          params: { from_session_id: "s-1", agent: "codex", note: "şuna bak" },
        },
      ]),
    );
    expect(cekirdek.gonderilen("send_message")).toEqual([]);
    await waitFor(() => expect((kutu as HTMLTextAreaElement).value).toBe(""));

    cekirdek.yayinla(giden());
    await userEvent.type(kutu, "@codex bir daha{Enter}");

    await waitFor(() =>
      expect(cekirdek.gonderilen("hand_off")).toMatchObject([
        { params: { from_session_id: "s-1", to_session_id: "s-2", note: "bir daha" } },
      ]),
    );
  });

  it("sends a message that calls the chat's own agent without the call", async () => {
    ac();
    await oturumuAc(GONDEREN);

    await userEvent.type(
      await screen.findByRole("textbox", { name: "Mesaj" }),
      "@claude devam{Enter}",
    );

    await waitFor(() =>
      expect(cekirdek.gonderilen("send_message")).toMatchObject([{ params: { text: "devam" } }]),
    );
  });

  it("opens a session for the work and lists it with its agent", async () => {
    ac();
    await oturumuAc(GONDEREN);
    await userEvent.click((await screen.findAllByRole("button", { name: "Devret" }))[0] as Element);
    await userEvent.click(pencere().getByRole("button", { name: "Alıcı ajan: Claude" }));
    await userEvent.click(pencere().getByRole("button", { name: "Codex" }));
    cekirdek.oturumlar = [
      { ...oturum("s-devredilen", "", SIMDI), agent: null },
      ...cekirdek.oturumlar,
    ];
    await userEvent.click(pencere().getByRole("button", { name: "Codex'e devret" }));

    expect(cekirdek.gonderilen("hand_off_to_new")).toEqual([
      {
        method: "hand_off_to_new",
        params: { from_session_id: "s-1", agent: "codex", note: "" },
      },
    ]);
    const yeni = await within(kenar().getByRole("navigation", { name: "Oturumlar" })).findByRole(
      "button",
      { name: /^Yeni oturum/ },
    );
    // The core learns the agent's name later; the window already knows it.
    expect(yeni.textContent).toBe("Yeni oturum");
    expect(yeni.querySelector("[data-ajan=codex]")).not.toBeNull();
  });

  it("keeps the dialog and says so when nothing was sent", async () => {
    cekirdek.devirHatasi = "unknown";
    ac();
    await oturumuAc(GONDEREN);
    await userEvent.click((await screen.findAllByRole("button", { name: "Devret" }))[0] as Element);
    await userEvent.click(pencere().getByRole("button", { name: "Codex'e devret" }));

    expect((await pencere().findByRole("alert")).textContent).toContain("Devir gönderilemedi");
  });

  it("closes the dialog when the chat already shows the failure", async () => {
    cekirdek.devirHatasi = "not_ready";
    ac();
    await oturumuAc(GONDEREN);
    await userEvent.click((await screen.findAllByRole("button", { name: "Devret" }))[0] as Element);
    await userEvent.click(pencere().getByRole("button", { name: "Codex'e devret" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("follows the handoff in the sender's chat, read from the receiver's record", async () => {
    cekirdek.kayitlar = { "s-1": [...gonderenKaydi(), giden()], "s-2": [alinan()] };
    ac();
    await oturumuAc(GONDEREN);

    expect(await screen.findByText("bekliyor")).toBeTruthy();
    expect(screen.getByText("Nota ekle")).toBeTruthy();
    cekirdek.yayinla(olay("s-2", { type: "handoff_delivered", handoff_id: "h-1" }));

    expect(screen.getByText("teslim edildi")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Alıcının sohbetini aç" }));
    expect(await screen.findByRole("region", { name: "Claude'dan devir" })).toBeTruthy();
  });

  it("hands the same note over again after a failure", async () => {
    cekirdek.kayitlar = {
      "s-1": [...gonderenKaydi(), giden()],
      "s-2": [alinan(), olay("s-2", { type: "handoff_failed", handoff_id: "h-1" })],
    };
    ac();
    await oturumuAc(GONDEREN);
    await userEvent.click(await screen.findByRole("button", { name: "Yeniden devret" }));

    expect(cekirdek.gonderilen("hand_off")).toMatchObject([
      { params: { to_session_id: "s-2", note: "Nota ekle" } },
    ]);
  });

  it("shows work waiting for a busy receiver above its composer, not as the user's message", async () => {
    cekirdek.kayitlar = {
      "s-2": [
        olay("s-2", { type: "user_message", text: "sürümü yükselt" }),
        alinan(),
        olay("s-2", {
          type: "message_queued",
          message_id: "m-1",
          text: "[Phoenix] Your teammate Claude…",
          handoff_id: "h-1",
        }),
      ],
    };
    ac();
    await oturumuAc(ALICI);

    const sira = within(await screen.findByRole("region", { name: "Sırada 1 devir" }));
    expect(sira.getByText("Nota ekle")).toBeTruthy();
    expect(screen.queryByText(/Your teammate/)).toBeNull();
    expect(screen.queryByText("Kopyala")).toBeNull();
    expect(screen.queryByRole("button", { name: "Devret" })).toBeNull();
  });

  it("offers nothing to hand over from a session that is only read", async () => {
    cekirdek.gecmis = [gecmisGirdisi("cli-1", "Eski sohbet", PROJE, true)];
    ac();
    await oturumuAc("Eski sohbet");

    expect(screen.queryByRole("button", { name: "Devret" })).toBeNull();
  });
});

describe("CanliUygulama: usage", () => {
  const pencere = (utilization: number) => ({
    name: "five_hour",
    utilization,
    resets_at_ms: SIMDI.getTime() + 3_600_000,
    duration_mins: 300,
  });
  const satir = (ad: RegExp) =>
    within(screen.getByRole("region", { name: "Kullanım" })).getByRole("button", { name: ad });

  it("shows the recorded usage at once, and a newer one when a session reports it", async () => {
    cekirdek.oturumlar = [oturum("s-1", "İzin testi", SIMDI)];
    cekirdek.kotalar = [{ agent: "claude", windows: [pencere(20)], at_ms: SIMDI.getTime() - 1000 }];
    ac();

    await waitFor(() => expect(satir(/^Claude/).textContent).toContain("%20"));
    cekirdek.yayinla({
      seq: 1,
      session_id: "s-1",
      at_ms: SIMDI.getTime(),
      type: "quota_updated",
      windows: [pencere(25)],
    });

    expect(satir(/^Claude/).textContent).toContain("%25");
    expect(satir(/^Codex/).textContent).toContain("bilinmiyor");
  });

  it("leads from an agent that is not connected to its card", async () => {
    cekirdek.codexDurumu = { status: "login_required" };
    cekirdek.oturumlar = [oturum("s-1", "İzin testi", SIMDI)];
    ac();
    await userEvent.click(await screen.findByRole("button", { name: /İzin testi/ }));
    expect(screen.queryByRole("article", { name: "Codex CLI" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Codex: Bağla" }));

    expect(screen.getByRole("article", { name: "Codex CLI" })).toBeTruthy();
  });
});

describe("CanliUygulama: searching the chats", () => {
  const sonuc = (kimlik: string, seq: number, metin: string, an = SIMDI): SearchResult => ({
    session_id: kimlik,
    seq,
    at_ms: an.getTime(),
    snippet: [
      { text: "Önce ", hit: false },
      { text: metin, hit: true },
    ],
  });
  const pencere = () => within(screen.getByRole("dialog", { name: "Ara" }));
  const alan = () => screen.getByRole("combobox", { name: "Sohbetlerde ara" });
  const sonuclar = () =>
    pencere()
      .queryAllByRole("option")
      .map((satir) => satir.querySelector("b")?.textContent);

  beforeEach(() => {
    cekirdek.oturumlar = [
      oturum("s-1", "Geri tuşu", SIMDI),
      { ...oturum("s-2", "Şema", SIMDI, "codex"), cwd: "C:/kod/baska" },
    ];
    cekirdek.gecmis = [gecmisGirdisi("cli-1", "Eski sohbet", PROJE, true)];
    cekirdek.aranan = {
      kendi: [
        sonuc("s-1", 7002, "kaydırma"),
        sonuc("s-2", 7003, "kaydırma"),
        sonuc("listede-yok", 7004, "kaydırma"),
      ],
      cli: [sonuc("cli-1", 1, "kaydırma")],
    };
    cekirdek.kayitlar["s-1"] = [
      { ...olay("s-1", { type: "user_message", text: "ilk mesaj" }), seq: 7001 },
      { ...olay("s-1", { type: "assistant_text", text: "Önce kaydırma" }), seq: 7002 },
    ];
  });

  it("opens with Ctrl+K or the sidebar and goes to the message that was chosen", async () => {
    const gidilen: (string | undefined)[] = [];
    const asil = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: HTMLElement) {
      gidilen.push(this.dataset.seq);
    };
    ac();
    await screen.findByText("Geri tuşu");
    await userEvent.click(kenar().getByRole("button", { name: /^Ara/ }));
    expect(alan()).toBe(document.activeElement);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Ara" })).toBeNull();

    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(alan(), "kaydırma");
    await waitFor(() => expect(sonuclar()).toHaveLength(3));
    expect(pencere().getByText("3 sonuç")).toBeTruthy();
    await userEvent.click(pencere().getByText("Geri tuşu"));

    expect(screen.queryByRole("dialog", { name: "Ara" })).toBeNull();
    await waitFor(() => expect(gidilen).toContain("7002"));
    Element.prototype.scrollIntoView = asil;
  });

  it("chooses with the arrows and Enter, going round at the ends", async () => {
    ac();
    await screen.findByText("Geri tuşu");
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(alan(), "kaydırma");
    await waitFor(() => expect(sonuclar()).toHaveLength(3));
    const secili = () =>
      pencere().getByRole("option", { selected: true }).querySelector("b")?.textContent;
    const sira = sonuclar();

    expect(secili()).toBe(sira[0]);
    await userEvent.keyboard("{ArrowUp}");
    expect(secili()).toBe(sira[2]);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(secili()).toBe(sira[1]);
    await userEvent.keyboard("{Enter}");

    expect(screen.queryByRole("dialog", { name: "Ara" })).toBeNull();
  });

  it("narrows down to the open project and to one agent", async () => {
    ac();
    await projeSec();
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(alan(), "kaydırma");
    await waitFor(() => expect(sonuclar()).toHaveLength(3));

    await userEvent.click(pencere().getByRole("button", { name: "odyssey" }));
    expect([...sonuclar()].sort()).toEqual(["Eski sohbet", "Geri tuşu"]);
    await userEvent.click(pencere().getByRole("button", { name: "Tüm projeler" }));
    await userEvent.click(pencere().getByRole("button", { name: "Ajan: hepsi" }));
    await userEvent.keyboard("{Escape}");
    expect(pencere().queryByRole("menu")).toBeNull();
    await userEvent.click(pencere().getByRole("button", { name: "Ajan: hepsi" }));
    await userEvent.click(pencere().getByRole("menuitemradio", { name: "Codex" }));

    expect(sonuclar()).toEqual(["Şema"]);
  });

  it("says when nothing is found and asks nothing for an empty field", async () => {
    ac();
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(alan(), "   ");
    await userEvent.type(alan(), "yok böyle");

    expect(await pencere().findByText("Bu sözcükleri içeren bir mesaj yok.")).toBeTruthy();
    const sorulan = cekirdek
      .gonderilen("search_sessions")
      .map((istek) => istek.method === "search_sessions" && istek.params.query);
    expect(sorulan.at(-1)).toBe("yok böyle");
    expect(sorulan).not.toContain("");
  });

  it("does not open over the settings", async () => {
    ac();
    await userEvent.keyboard("{Control>},{/Control}");
    await screen.findByRole("heading", { name: "Genel" });

    await userEvent.keyboard("{Control>}k{/Control}");

    expect(screen.queryByRole("dialog", { name: "Ara" })).toBeNull();
  });

  it("opens a long session at its newest message", async () => {
    ac();
    await userEvent.click(await screen.findByText("Geri tuşu"));
    await screen.findByText("ilk mesaj");

    expect(document.querySelector(".scroll")?.classList.contains("sondan")).toBe(true);
  });
});

describe("the sidebar", () => {
  it("leads to the control room and to the accounts", async () => {
    ac();
    await userEvent.click((await digerleri()).getByRole("menuitem", { name: /^Ajanlar/ }));
    await userEvent.click(await screen.findByRole("button", { name: "Sohbete dön" }));

    await userEvent.click(
      (await digerleri()).getByRole("menuitem", { name: "Hesaplar ve modeller" }),
    );
    expect(await screen.findByRole("heading", { name: "Hesaplar ve modeller" })).toBeTruthy();
  });
});

describe("the vault", () => {
  it("has no place in the sidebar until it is turned on", async () => {
    ac();
    await screen.findByRole("button", { name: "Klasör seç" });

    expect(kenar().queryByRole("button", { name: "Vault" })).toBeNull();
  });

  it("opens from the sidebar and leads back to the chat", async () => {
    cekirdek.vault = new SahteVault({ "ilk.md": "# İlk not\n" });
    ac();
    await userEvent.click(await kenar().findByRole("button", { name: "Vault" }));
    await userEvent.click(await screen.findByRole("button", { name: "Notlar" }));
    await userEvent.click(await screen.findByRole("treeitem", { name: "ilk.md" }));
    expect(await screen.findByRole("heading", { name: "İlk not" })).toBeTruthy();

    await userEvent.click(screen.getAllByRole("button", { name: "Sohbete dön" })[0] as Element);
    expect(yazmaKutusu()).toBeTruthy();
  });

  it("is turned on in the settings and opened from there", async () => {
    cekirdek.vault = new SahteVault();
    cekirdek.vault.ayar = { ...cekirdek.vault.ayar, on: false };
    ac();
    await screen.findByRole("button", { name: "Klasör seç" });
    await userEvent.keyboard("{Control>},{/Control}");
    await userEvent.click(screen.getByRole("button", { name: "Vault" }));
    await userEvent.click(await screen.findByRole("switch", { name: "Vault'u kullan" }));
    await userEvent.click(await screen.findByRole("button", { name: "Vault'u aç" }));

    expect(await screen.findByRole("heading", { name: "Vault boş" })).toBeTruthy();
    await userEvent.click(screen.getAllByRole("button", { name: "Sohbete dön" })[0] as Element);
    expect(await kenar().findByRole("button", { name: "Vault" })).toBeTruthy();
  });

  it("does not open the settings over a text that is not saved", async () => {
    cekirdek.vault = new SahteVault({ "ilk.md": "metin" });
    ac();
    await userEvent.click(await kenar().findByRole("button", { name: "Vault" }));
    await userEvent.click(await screen.findByRole("button", { name: "Notlar" }));
    await userEvent.click(await screen.findByRole("treeitem", { name: "ilk.md" }));
    await userEvent.click(await screen.findByRole("button", { name: "Düzenle" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Not metni" }), "yeni");
    await userEvent.keyboard("{Control>},{/Control}");

    expect(screen.getByRole("alert").textContent).toContain("Kaydedilmemiş");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Not metni" }).value).toContain(
      "yeni",
    );
  });
});
