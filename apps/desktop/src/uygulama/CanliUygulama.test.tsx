import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 18, 10, 0);
const PROJE = "C:/kod/odyssey";

/** The core, answering from a script; it records every request. */
class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  oturumlar: SessionSummary[] = [];
  kayitlar: Record<string, Event[]> = {};
  baslatmaHatasi: AgentState | null = null;
  ajanDurumu: AgentState = { status: "ready" };
  #dinleyici: ((olay: Event) => void) | null = null;

  baslat = vi.fn(async () => {});

  istek = vi.fn(async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    switch (istek.method) {
      case "list_sessions":
        return { type: "sessions", sessions: this.oturumlar };
      case "agent_status":
        return { type: "agent_status", agent: "claude", state: this.ajanDurumu };
      case "start_session":
        if (this.baslatmaHatasi) {
          throw new IstekHatasi({
            code: "agent_not_ready",
            message: "the agent cannot start",
            agent_state: this.baslatmaHatasi,
          });
        }
        return { type: "session_started", session_id: "s-yeni" };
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

  olaylariTamamla = vi.fn(async (oturum: string) => {
    for (const olay of this.kayitlar[oturum] ?? []) {
      this.#dinleyici?.(olay);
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
  };
}

let seq = 0;
function olay(oturum: string, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: SIMDI.getTime(), ...govde } as Event;
}

function oturum(kimlik: string, baslik: string, son: Date): SessionSummary {
  return {
    session_id: kimlik,
    title: baslik,
    cwd: PROJE,
    started_at_ms: son.getTime(),
    last_event_at_ms: son.getTime(),
  };
}

let cekirdek: SahteCekirdek;

beforeEach(() => {
  cekirdek = new SahteCekirdek();
});

function ac(kabuk: Kabuk = sahteKabuk()) {
  render(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  return kabuk;
}

const kenar = () => within(screen.getByRole("complementary"));
const yazmaKutusu = () => screen.getByRole("textbox", { name: "Mesaj" });

async function projeSec(): Promise<void> {
  await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));
  await waitFor(() => expect(kenar().getByText("odyssey")).toBeTruthy());
}

async function yazVeGonder(metin: string): Promise<void> {
  await userEvent.type(yazmaKutusu(), metin);
  await userEvent.keyboard("{Control>}{Enter}{/Control}");
}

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

    expect(claude.getByText("Giriş gerekiyor")).toBeTruthy();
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
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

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
        { method: "start_session", params: { cwd: PROJE, prompt: "testleri çalıştır" } },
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

    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.getByText("Bir kural Bash çağrısını reddetti")).toBeTruthy();
  });

  it("shows the context share the last turn reported", async () => {
    ac();
    await projeSec();
    await yazVeGonder("yaz");
    await waitFor(() => expect(cekirdek.gonderilen("start_session")).toHaveLength(1));
    expect(screen.getByText("bilinmiyor")).toBeTruthy();

    cekirdek.yayinla(
      olay("s-yeni", { type: "user_message", text: "yaz" }),
      olay("s-yeni", {
        type: "turn_finished",
        is_error: false,
        context: { used_tokens: 46_573, window_tokens: 1_000_000 },
      }),
    );

    expect(screen.getByText("5%")).toBeTruthy();
  });
});
