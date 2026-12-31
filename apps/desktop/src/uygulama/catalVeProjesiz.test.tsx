import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { SessionTree } from "../protokol/uretilen/SessionTree";
import type { SuggestedSession } from "../protokol/uretilen/SuggestedSession";
import { ILK_SORULAN } from "../sorulanModel/sorulanModel";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { EklenenDosyalar, Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 22, 15, 0);
const an = (saat: number, dakika: number) => new Date(2026, 11, 22, saat, dakika).getTime();
const BASLIK = "Geri tuşu";
const PROJE = "C:\\kod\\odyssey";
const GECICI = "C:\\gecici\\phoenix-session-0123456789abcdef0123456789abcdef";

const ozet = (kimlik: string, ek: Partial<SessionSummary> = {}): SessionSummary => ({
  session_id: kimlik,
  title: BASLIK,
  cwd: PROJE,
  agent: "claude",
  started_at_ms: an(14, 0),
  last_event_at_ms: an(14, 55),
  running: false,
  ...ek,
});

const olay = (oturum: string, seq: number, at_ms: number, govde: Record<string, unknown>): Event =>
  ({ seq, session_id: oturum, at_ms, ...govde }) as Event;

/** Two finished turns; the replies are the third and the sixth event. */
const ikiTur = (ajan: AgentKind = "claude"): Event[] => [
  olay("s-1", 1, an(14, 50), { type: "session_started", agent: ajan, cwd: PROJE, model: null }),
  olay("s-1", 2, an(14, 50), { type: "user_message", text: BASLIK }),
  olay("s-1", 3, an(14, 52), { type: "assistant_text", text: "İlk cevap." }),
  olay("s-1", 4, an(14, 52), { type: "turn_finished", is_error: false, context: null }),
  olay("s-1", 5, an(14, 54), { type: "user_message", text: "Peki ya kaydırma?" }),
  olay("s-1", 6, an(14, 55), { type: "assistant_text", text: "İkinci cevap." }),
  olay("s-1", 7, an(14, 55), { type: "turn_finished", is_error: false, context: null }),
];

const catalBasi = (copied: boolean) =>
  olay("s-catal", 1, an(14, 58), {
    type: "session_forked",
    from_session_id: "s-1",
    from_seq: 3,
    from_at_ms: an(14, 52),
    agent: "claude",
    cwd: PROJE,
    title: BASLIK,
    messages: [
      { from: { kind: "user" }, text: BASLIK },
      { from: { kind: "agent", agent: "claude" }, text: "İlk cevap." },
    ],
    left_out: 0,
    copied,
  });

const AGAC: SessionTree = {
  branches: [
    {
      session_id: "s-1",
      title: BASLIK,
      depth: 0,
      from_at_ms: null,
      messages: 4,
      removed: false,
      summary: null,
      summary_tokens: null,
    },
    {
      session_id: "s-catal",
      title: "son değer",
      depth: 1,
      from_at_ms: an(14, 52),
      messages: 6,
      removed: false,
      summary: null,
      summary_tokens: 2_000,
    },
  ],
  lineage: [
    {
      session_id: "s-1",
      agent: "claude",
      name: "Planlayıcı",
      depth: 0,
      at_ms: an(14, 50),
      started_by: { kind: "user" },
    },
    {
      session_id: "s-2",
      agent: "codex",
      name: null,
      depth: 1,
      at_ms: an(14, 53),
      started_by: { kind: "handoff", from_agent: "claude" },
    },
  ],
};

const reddet = (): never => {
  throw new IstekHatasi({ code: "invalid_request", message: "refused", agent_state: null });
};

class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  oturumlar = [ozet("s-1")];
  kayitlar: Record<string, Event[]> = { "s-1": ikiTur(), "s-catal": [catalBasi(false)] };
  gecmis: AgentHistoryEntry[] = [];
  oneriler: SuggestedSession[] = [];
  agac = AGAC;
  catalOlmaz = false;
  ozetOlmaz = false;
  silinmez = false;
  klasorOlmaz = false;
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
          agents: (["claude", "codex"] as const).map((agent) => ({
            agent,
            state: { status: "ready" },
            version: null,
          })),
        };
      case "list_agent_history":
        return { type: "agent_history", entries: this.gecmis };
      case "read_agent_history":
        return {
          type: "agent_transcript",
          events: [
            { type: "assistant_text", text: "Eski cevap." },
            { type: "turn_finished", is_error: false, context: null },
          ],
        };
      case "get_workspace_settings":
        return {
          type: "workspace_settings",
          settings: {
            worktree_per_session: false,
            moving_chats_on: true,
            skill_suggestions_on: false,
          },
        };
      case "fork_session":
        if (this.catalOlmaz) {
          return reddet();
        }
        this.oturumlar = [ozet("s-catal", { forked_from: "s-1" }), ...this.oturumlar];
        return { type: "session_started", session_id: "s-catal" };
      case "replay_events":
        return { type: "events", events: this.kayitlar[istek.params.session_id] ?? [] };
      case "mark_session": {
        const { session_id, ...isaret } = istek.params;
        this.oturumlar = this.oturumlar.map((biri) =>
          biri.session_id === session_id ? { ...biri, ...isaret } : biri,
        );
        return { type: "accepted" };
      }
      case "delete_session": {
        const { session_id } = istek.params;
        if (this.silinmez) {
          return reddet();
        }
        this.oturumlar = this.oturumlar.filter((biri) => biri.session_id !== session_id);
        return { type: "accepted" };
      }
      case "get_session_tree":
        return { type: "session_tree", tree: this.agac };
      case "summarise_branch": {
        if (this.ozetOlmaz) {
          return reddet();
        }
        const summary = {
          text: "İki test eklendi.",
          model: "claude-sonnet-5-5",
          tokens: 1_600,
          at_ms: an(15, 0),
          outdated: false,
        };
        const branches = AGAC.branches.map((dal) => (dal.depth === 0 ? dal : { ...dal, summary }));
        this.agac = { ...AGAC, branches };
        return { type: "branch_summary", summary };
      }
      case "scratch_folder":
        return this.klasorOlmaz ? reddet() : { type: "scratch_folder", path: GECICI };
      case "start_scratch_session":
        this.oturumlar = [ozet("s-gecici", { cwd: GECICI, scratch: true, title: "notlar" })];
        return { type: "session_started", session_id: "s-gecici" };
      case "start_session":
        return { type: "session_started", session_id: "s-yeni" };
      case "suggest_sessions":
        return { type: "suggestions", suggestions: this.oneriler };
      default:
        return { type: "accepted" };
    }
  };

  gonderilen(...adlar: Request["method"][]): Request[] {
    return this.istekler.filter((istek) => adlar.includes(istek.method));
  }

  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyici = dinleyici;
    return () => {};
  }

  olaylariTamamla = async (oturum: string) => {
    this.yayinla(...(this.kayitlar[oturum] ?? []));
    this.kayitlar[oturum] = [];
  };

  yayinla(...olaylar: Event[]): void {
    act(() => {
      for (const parca of olaylar) {
        this.#dinleyici?.(parca);
      }
    });
  }
}

const dosyaEkle = vi.fn(
  async (_: string): Promise<EklenenDosyalar> => ({ names: [], refused: [] }),
);

const klasoruAc = vi.fn(async () => {});

const kabuk: Kabuk = {
  klasorYerleri: async () => ["files", "terminal"],
  klasoruAc,
  cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
  klasorSec: async () => PROJE,
  dosyaEkle,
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
  dosyaEkle.mockClear();
  klasoruAc.mockClear();
  localStorage.clear();
});

const kenar = () => within(screen.getByRole("complementary", { name: "Kenar çubuğu" }));
const mesaj = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });
const catallar = () => screen.queryAllByRole("button", { name: "Buradan çatalla" });

async function ac(): Promise<void> {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await waitFor(() => expect(document.querySelector(".srow")).toBeTruthy());
}

async function oturumuAc(ad = BASLIK): Promise<void> {
  await ac();
  await userEvent.click(await kenar().findByRole("button", { name: new RegExp(`^${ad}`) }));
}

describe("the menu of a chat in the sidebar", () => {
  const sec = async (oge: string, ad = BASLIK) => {
    fireEvent.contextMenu(kenar().getByRole("button", { name: new RegExp(`^${ad}`) }));
    await userEvent.click(screen.getByRole("menuitem", { name: oge }));
  };

  it("branches a chat that is not open where it is now, and opens the branch", async () => {
    await ac();
    await sec("Dallandır");
    await waitFor(() =>
      expect(cekirdek.gonderilen("fork_session")).toEqual([
        { method: "fork_session", params: { session_id: "s-1", seq: 6 } },
      ]),
    );
    expect(await kenar().findByRole("button", { name: /Çatal/i })).toBeTruthy();
  });

  it("deletes a chat only after it was asked, and tells when that failed", async () => {
    await oturumuAc();
    await sec("Sil");
    const pencere = await screen.findByRole("dialog", { name: "Sohbet silinsin mi?" });
    expect(within(pencere).getByText(/geri alınamaz/)).toBeTruthy();
    // Enter alone deletes nothing: the focus is on the button that does not.
    expect(document.activeElement?.textContent).toBe("İptal");
    await userEvent.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cekirdek.gonderilen("delete_session")).toEqual([]);

    await sec("Sil");
    cekirdek.silinmez = true;
    await userEvent.click(screen.getByRole("button", { name: "Kalıcı olarak sil" }));
    expect(await screen.findByText(/Sohbet silinemedi/)).toBeTruthy();
    cekirdek.silinmez = false;
    await userEvent.click(screen.getByRole("button", { name: "Kalıcı olarak sil" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cekirdek.gonderilen("delete_session").at(-1)).toEqual({
      method: "delete_session",
      params: { session_id: "s-1" },
    });
    expect(kenar().queryByRole("button", { name: new RegExp(`^${BASLIK}`) })).toBeNull();
    expect(screen.queryByText("İkinci cevap.")).toBeNull();
  });

  it("puts a chat into a group of the user's, opens its folder and copies its words", async () => {
    const yazilan = vi.fn(async (_: string) => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: yazilan } });
    await ac();
    fireEvent.contextMenu(kenar().getByRole("button", { name: new RegExp(`^${BASLIK}`) }));
    await userEvent.hover(screen.getByRole("menuitem", { name: "Taşı" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Yeni grup…" }));
    await userEvent.keyboard("Okul{Enter}");
    expect(await kenar().findByText("Okul")).toBeTruthy();

    fireEvent.contextMenu(kenar().getByRole("button", { name: new RegExp(`^${BASLIK}`) }));
    await userEvent.hover(screen.getByRole("menuitem", { name: "Şununla aç" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Dosya gezgini" }));
    expect(klasoruAc.mock.calls).toEqual([[PROJE, "files"]]);

    fireEvent.contextMenu(kenar().getByRole("button", { name: new RegExp(`^${BASLIK}`) }));
    await userEvent.hover(screen.getByRole("menuitem", { name: "Diğer" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Sohbeti kopyala" }));
    await waitFor(() => expect(yazilan).toHaveBeenCalledOnce());
    expect(yazilan.mock.lastCall?.[0]).toMatch(/^\*\*Sen:\*\* .+\n\n\*\*Claude:\*\* İlk cevap\./);
    vi.unstubAllGlobals();
  });

  it("keeps a chat at the top under the name the user gives it, until it is opened unread", async () => {
    await ac();
    await sec("Sabitle");
    expect(await kenar().findByText("Sabitlenenler")).toBeTruthy();
    expect(kenar().queryByText("Bugün")).toBeNull();

    await sec("Yeniden adlandır");
    await userEvent.keyboard("Ev{Enter}");
    await sec("Okunmadı yap", "Ev");
    expect(await kenar().findByRole("img", { name: "okunmamış" })).toBeTruthy();
    await userEvent.click(kenar().getByRole("button", { name: /^Ev/ }));
    await waitFor(() => expect(kenar().queryByRole("img", { name: "okunmamış" })).toBeNull());
    expect(
      cekirdek.gonderilen("mark_session").map((istek) => "params" in istek && istek.params),
    ).toEqual([
      { session_id: "s-1", pinned: true },
      { session_id: "s-1", title: "Ev" },
      { session_id: "s-1", unread: true },
      { session_id: "s-1", unread: false },
    ]);
  });
});

describe("a branch", () => {
  it("starts after the reply whose button is pressed and opens with what went before it", async () => {
    await oturumuAc();
    await screen.findByText("İkinci cevap.");
    expect(catallar()).toHaveLength(2);

    await userEvent.click(catallar()[0] as HTMLElement);

    expect(cekirdek.gonderilen("fork_session")).toEqual([
      { method: "fork_session", params: { session_id: "s-1", seq: 3 } },
    ]);
    expect(await screen.findByText("Çatal burada başladı")).toBeTruthy();
    expect(screen.getByText("İlk cevap.")).toBeTruthy();
    expect(screen.queryByText("İkinci cevap.")).toBeNull();
    expect(screen.getByText("14:52").parentElement?.textContent).toBe(
      "Asıl oturumdaki 14:52 mesajından ayrıldı",
    );
    // The CLI branches its own conversation here, so nothing is said of a copy.
    expect(screen.queryByText(/özetlenmemiş kopya/)).toBeNull();
    expect(cekirdek.gonderilen("start_session", "send_message")).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: "Asıl oturuma git" }));
    expect(screen.getByText("İkinci cevap.")).toBeTruthy();
  });

  it("is not offered on the reply of a turn that still runs", async () => {
    await oturumuAc();
    await screen.findByText("İkinci cevap.");
    cekirdek.yayinla(
      olay("s-1", 8, an(14, 57), { type: "user_message", text: "Devam et." }),
      olay("s-1", 9, an(14, 58), { type: "assistant_text", text: "Yarım cevap" }),
    );

    expect(catallar()).toHaveLength(2);
    const suren = screen.getByText("Yarım cevap").closest(".amsg") as HTMLElement;
    expect(within(suren).queryByRole("button", { name: "Buradan çatalla" })).toBeNull();
    await userEvent.click(catallar()[1] as HTMLElement);
    expect(cekirdek.gonderilen("fork_session")).toEqual([
      { method: "fork_session", params: { session_id: "s-1", seq: 6 } },
    ]);
  });

  it("is not offered for a local model, nor for a session the CLI keeps", async () => {
    cekirdek.oturumlar = [ozet("s-1", { agent: "local" })];
    cekirdek.kayitlar["s-1"] = ikiTur("local");
    cekirdek.gecmis = [
      {
        agent: "claude",
        agent_session_id: "cli-1",
        title: "Eski sohbet",
        cwd: PROJE,
        last_active_ms: an(9, 0),
        in_list: true,
        taken_over: false,
      },
    ];
    await oturumuAc();
    await screen.findByText("İkinci cevap.");
    expect(screen.getAllByRole("button", { name: "Kopyala" })).toHaveLength(2);
    expect(catallar()).toEqual([]);

    await userEvent.click(kenar().getByRole("button", { name: /Eski sohbet/ }));
    await screen.findByText("Eski cevap.");
    expect(catallar()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Eski sohbet", expanded: false }));
    expect(screen.queryByRole("menuitem", { name: "Oturum ağacı" })).toBeNull();
  });

  it("says it could not be opened and leaves the session where it is", async () => {
    cekirdek.catalOlmaz = true;
    await oturumuAc();
    await screen.findByText("İkinci cevap.");

    await userEvent.click(catallar()[1] as HTMLElement);

    expect((await screen.findByRole("alert")).textContent).toBe("Çatal açılamadı.");
    expect(screen.getByText("İkinci cevap.")).toBeTruthy();
  });

  it("says so when its agent only reads a copy, planned or not", async () => {
    const kopya = /CLI geçmişi değil, özetlenmemiş kopya/;
    cekirdek.kayitlar["s-catal"] = [catalBasi(true)];
    cekirdek.oturumlar = [
      ozet("s-catal", { forked_from: "s-1" }),
      ozet("s-gec", { title: "Geç kalan", forked_from: "s-1" }),
      ozet("s-1"),
    ];
    await oturumuAc("Çatal: Geri tuşu");
    expect(await screen.findByText(kopya)).toBeTruthy();

    await userEvent.click(kenar().getByRole("button", { name: /Geç kalan/ }));
    cekirdek.yayinla({ ...catalBasi(false), session_id: "s-gec" });
    expect(await screen.findByText("Çatal burada başladı")).toBeTruthy();
    expect(screen.queryByText(kopya)).toBeNull();
    cekirdek.yayinla(olay("s-gec", 2, an(14, 59), { type: "fork_copied" }));
    expect(screen.getByText(kopya)).toBeTruthy();
  });

  it("stands indented under the session it came from, whichever is newer", async () => {
    cekirdek.oturumlar = [
      ozet("s-catal", { forked_from: "s-1", last_event_at_ms: an(14, 59) }),
      ozet("s-baska", { title: "Araya giren", last_event_at_ms: an(14, 58) }),
      ozet("s-1", { last_event_at_ms: an(9, 0) }),
      ozet("s-yetim", { title: "Yetim", forked_from: "s-yok", last_event_at_ms: an(8, 0) }),
    ];
    await ac();

    const satirlar = kenar()
      .getAllByRole("button")
      .filter((dugme) => dugme.classList.contains("srow"))
      .map((dugme) => [
        dugme.querySelector(".stitle")?.textContent,
        dugme.classList.contains("catal"),
      ]);
    expect(satirlar).toEqual([
      [BASLIK, false],
      [`Çatal: ${BASLIK}`, true],
      ["Araya giren", false],
      ["Çatal: Yetim", false],
    ]);
  });
});

describe("the session tree", () => {
  const agaciAc = async () => {
    await oturumuAc();
    await userEvent.click(screen.getByRole("button", { name: BASLIK, expanded: false }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Oturum ağacı" }));
    const panel = within(screen.getByRole("complementary", { name: "Oturum ağacı" }));
    await panel.findByText("Dallar");
    return panel;
  };

  it("shows the branches and who started whom, and opens a branch", async () => {
    const panel = await agaciAc();

    expect(panel.getByText("1 çatal")).toBeTruthy();
    expect(panel.getByText("asıl oturum · 4 mesaj")).toBeTruthy();
    const soy = panel.getAllByRole("listitem").map((satir) => satir.textContent);
    expect(soy).toEqual([
      "SSenoturumu açtı14:50",
      "Claude · Planlayıcısenin isteğinle14:50",
      "Codex← Claude14:53",
    ]);
    await userEvent.click(
      panel.getByRole("button", { name: /Çatal: son değer.*14:52 mesajından ayrıldı · 6 mesaj/ }),
    );
    expect(await screen.findByText("Çatal burada başladı")).toBeTruthy();
  });

  it("writes a summary only when asked to, with its model and what it took", async () => {
    const panel = await agaciAc();
    expect(panel.getByText("Bu dalın özeti yok.")).toBeTruthy();
    expect(panel.getByText("yaklaşık 2.0k token")).toBeTruthy();
    expect(cekirdek.gonderilen("summarise_branch")).toEqual([]);

    await userEvent.click(panel.getByRole("button", { name: "Özet çıkar" }));

    expect(await panel.findByText("İki test eklendi.")).toBeTruthy();
    expect(panel.getByText("Dal özeti · Sonnet 5.5 · 1.6k token harcandı")).toBeTruthy();
    expect(cekirdek.gonderilen("summarise_branch", "send_message")).toEqual([
      { method: "summarise_branch", params: { session_id: "s-catal", model: ILK_SORULAN } },
    ]);
  });

  it("offers no summary where the core can make none, and says when one failed", async () => {
    cekirdek.ozetOlmaz = true;
    const panel = await agaciAc();
    await userEvent.click(panel.getByRole("button", { name: "Özet çıkar" }));
    expect((await panel.findByRole("alert")).textContent).toContain("Özet çıkarılamadı");

    const branches = AGAC.branches.map((dal) => ({ ...dal, summary_tokens: null }));
    cekirdek.agac = { ...AGAC, branches };
    await userEvent.click(panel.getByRole("button", { name: "Kapat" }));
    await userEvent.click(screen.getByRole("button", { name: BASLIK, expanded: false }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Oturum ağacı" }));
    await screen.findByText("Dallar");
    expect(screen.queryByRole("button", { name: "Özet çıkar" })).toBeNull();
    expect(screen.queryByText("Bu dalın özeti yok.")).toBeNull();
  });
});

describe("a session without a project", () => {
  const projesizeGec = async () => {
    await ac();
    await userEvent.click(await screen.findByRole("button", { name: "Projesiz başla" }));
    return within(await screen.findByRole("region", { name: "Yeni sohbet" }));
  };

  it("says what cannot be promised of it, then starts in a folder of its own", async () => {
    const acilis = await projesizeGec();

    expect(
      acilis.getByText(/Komutlar dışarı çıkabildiği için her komut sana sorulur/),
    ).toBeTruthy();
    await waitFor(() => expect(mesaj().disabled).toBe(false));
    await userEvent.type(mesaj(), "karşılaştır{Enter}");

    expect(cekirdek.gonderilen("start_session", "start_scratch_session")).toEqual([
      {
        method: "start_scratch_session",
        params: {
          prompt: "karşılaştır",
          agent: "claude",
          model: null,
          definition_id: null,
          routing: { attached: 0, answer: null },
        },
      },
    ]);
    await waitFor(() => expect(screen.queryByRole("region", { name: "Yeni sohbet" })).toBeNull());
  });

  it("starts with Codex too, and says that it can read other files", async () => {
    const acilis = await projesizeGec();
    await waitFor(() => expect(mesaj().disabled).toBe(false));
    await userEvent.click(screen.getByRole("button", { name: /^Ajan ve model/ }));
    const menu = within(screen.getByRole("dialog"));
    await userEvent.click(menu.getByRole("button", { name: /^Codex/ }));
    await userEvent.click(
      within(menu.getByRole("group", { name: "Codex CLI" })).getAllByRole("button")[0] as Element,
    );

    expect(acilis.getByText(/^Codex .*başka dosyaları sormadan okuyabilir/)).toBeTruthy();
    expect(acilis.queryByText(/yalnızca bu sohbetin geçici klasöründe dokunur/)).toBeNull();
    expect(acilis.queryByRole("alert")).toBeNull();
    await userEvent.type(mesaj(), "karşılaştır{Enter}");
    expect(cekirdek.gonderilen("start_session", "start_scratch_session")).toMatchObject([
      { method: "start_scratch_session", params: { agent: "codex" } },
    ]);
  });

  it("waits for its folder, and asks again when none could be made", async () => {
    cekirdek.klasorOlmaz = true;
    const hata = vi.spyOn(console, "error").mockImplementation(() => {});
    const kutu = await projesizeGec();
    expect((await kutu.findByRole("alert")).textContent).toContain("Geçici klasör açılamadı.");
    expect(mesaj().disabled).toBe(true);

    cekirdek.klasorOlmaz = false;
    await userEvent.click(kutu.getByRole("button", { name: "Yeniden dene" }));

    await waitFor(() => expect(mesaj().disabled).toBe(false));
    expect(kutu.queryByRole("alert")).toBeNull();
    hata.mockRestore();
  });

  it("goes back to a project, where the session starts as always", async () => {
    await projesizeGec();
    await userEvent.click(screen.getByRole("radio", { name: "Kod" }));
    await userEvent.click(kenar().getByRole("button", { name: /Klasör seç/ }));

    expect(screen.queryByRole("region", { name: "Yeni sohbet" })).toBeNull();
    await userEvent.type(mesaj(), "projede{Enter}");
    expect(cekirdek.gonderilen("start_session", "start_scratch_session")).toMatchObject([
      { method: "start_session", params: { cwd: PROJE } },
    ]);
  });

  it("takes files before its first message; the shell is told the folder's name alone", async () => {
    dosyaEkle.mockResolvedValueOnce({
      names: ["notlar.csv"],
      refused: [{ name: ".env", problem: "secret" }],
    });
    await projesizeGec();
    await waitFor(() => expect(mesaj().disabled).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Ekle" }));

    expect(dosyaEkle.mock.calls).toEqual([["phoenix-session-0123456789abcdef0123456789abcdef"]]);
    expect((await screen.findByRole("status")).textContent).toContain("notlar.csv");
    expect(screen.getByRole("alert").textContent).toContain(".env kopyalanmadı");
    dosyaEkle.mockResolvedValueOnce({ names: ["notlar.csv", "ozet.md"], refused: [] });
    await userEvent.click(screen.getByRole("button", { name: "Ekle" }));
    await screen.findByText(/ozet\.md/);
    await userEvent.type(mesaj(), "karşılaştır{Enter}");
    await waitFor(() => expect(screen.queryByRole("status")).toBeNull());
    // The routing rules look at how many different files came with the message.
    expect(cekirdek.gonderilen("start_scratch_session")).toMatchObject([
      { params: { routing: { attached: 2 } } },
    ]);
  });

  it("shows a file kept from it on a card that can add one, and a rule's refusal as before", async () => {
    localStorage.setItem("phoenix.anaKip", "sohbet");
    cekirdek.oturumlar = [ozet("s-1", { cwd: GECICI, scratch: true })];
    const red = (istek: string, tool: string, source: string, seq: number) => [
      olay("s-1", seq, an(14, 56), {
        type: "permission_requested",
        request_id: istek,
        fingerprint: "",
        tool_use_id: null,
        tool,
        input: { file_path: `${PROJE}\\README.md` },
        risk: "normal",
      }),
      olay("s-1", seq + 1, an(14, 56), {
        type: "permission_resolved",
        request_id: istek,
        decision: "deny",
        source,
      }),
    ];
    cekirdek.kayitlar["s-1"] = [
      ...ikiTur(),
      ...red("r-1", "Read", "folder", 8),
      ...red("r-2", "Write", "folder", 10),
      ...red("r-3", "Read", "rule", 12),
    ];
    await oturumuAc();

    const kart = within(
      await screen.findByRole("region", { name: "Okuma engellendi: geçici klasörün dışında" }),
    );
    expect(kart.getByText(`${PROJE}\\README.md`)).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Yazma engellendi: geçici klasörün dışında" }),
    ).toBeTruthy();
    expect(document.querySelectorAll(".kural")).toHaveLength(1);
    await userEvent.click(kart.getByRole("button", { name: "Dosya ekle" }));
    expect(dosyaEkle.mock.calls).toEqual([["phoenix-session-0123456789abcdef0123456789abcdef"]]);
  });

  it("moves to Codex after saying what it can read; one with a project takes no files", async () => {
    cekirdek.oturumlar = [
      ozet("s-1", { cwd: GECICI, scratch: true }),
      ozet("s-2", { title: "Projeli", last_event_at_ms: an(9, 0) }),
    ];
    localStorage.setItem("phoenix.anaKip", "sohbet");
    await oturumuAc();
    await userEvent.click(screen.getByRole("button", { name: BASLIK, expanded: false }));
    await userEvent.click(screen.getByRole("menuitem", { name: /Codex'e taşı/ }));
    const pencere = within(screen.getByRole("dialog"));
    expect(pencere.getByText(/başka dosyaları sormadan okuyabilir/)).toBeTruthy();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("radio", { name: "Kod" }));
    await userEvent.click(kenar().getByRole("button", { name: /Projeli/ }));
    await userEvent.click(screen.getByRole("button", { name: "Projeli", expanded: false }));
    expect(screen.getByRole("menuitem", { name: /Codex'e taşı/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ekle" })).toBeNull();
  });
});

describe("the suggested sessions", () => {
  it("say why they are there; one is continued by writing in it, and nothing is sent", async () => {
    cekirdek.oneriler = [{ session_id: "s-1", reason: "unfinished" }];
    await ac();

    const bolum = within(await screen.findByRole("region", { name: "Önerilen oturumlar" }));
    expect(bolum.getByText("Tur yarım kaldı")).toBeTruthy();
    expect(bolum.getByText("14:55")).toBeTruthy();
    expect(bolum.getByText(/hiçbir yere gönderilmez/)).toBeTruthy();
    await userEvent.click(bolum.getByRole("button", { name: `Sürdür: ${BASLIK}` }));

    expect(await screen.findByText("İkinci cevap.")).toBeTruthy();
    expect(document.activeElement).toBe(mesaj());
    expect(cekirdek.gonderilen("send_message", "start_session")).toEqual([]);
  });

  it("have no section when there are none", async () => {
    await ac();
    await waitFor(() => expect(cekirdek.gonderilen("suggest_sessions")).toHaveLength(1));

    expect(screen.queryByText("Önerilen oturumlar")).toBeNull();
    expect(screen.queryByText(/hiçbir yere gönderilmez/)).toBeNull();
  });
});
