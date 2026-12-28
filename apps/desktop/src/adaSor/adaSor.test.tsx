import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdaUygulama } from "../ada/AdaUygulama";
import { IstekHatasi } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { Event } from "../protokol/uretilen/Event";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { SorTusuBasisi } from "../uygulama/kabuk";

import { isYaptiMi } from "./useAdaSor";

const SIMDI = 1_700_000_000_000;
const ODYSSEY: SessionSummary = {
  session_id: "s-1",
  title: "Geri tuşu",
  cwd: "C:\\kod\\odyssey",
  agent: "claude",
  started_at_ms: SIMDI,
  last_event_at_ms: SIMDI,
  running: true,
};
const OPUS: AgentModel = {
  id: "opus",
  name: "Opus 5.6",
  description: "",
  is_default: false,
  efforts: ["low", "high"],
};

let dinleyici: (olay: Event) => void;
let tusla: (basis: SorTusuBasisi) => void;
const tusaBas = () => tusla("short");
let oturumlar: SessionSummary[];
let izinler: PermissionConfig;
const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
const kabuk = {
  adaYerlestir: vi.fn(async () => {}),
  anaPencereyiGoster: vi.fn(async () => {}),
  adaSorulunca: vi.fn(async (haber: typeof tusla) => {
    tusla = haber;
  }),
};
const cekirdek = {
  baslat: async () => {},
  olaylariDinle: (yeni: (olay: Event) => void) => {
    dinleyici = yeni;
    return () => {};
  },
  olaylariTamamla: async () => {},
  istek,
};

let seq = 0;
const olay = (govde: Record<string, unknown>, oturum = "yeni") => {
  seq += 1;
  act(() => dinleyici({ seq, session_id: oturum, at_ms: SIMDI, ...govde } as Event));
};
const bekle = () => act(() => vi.advanceTimersByTimeAsync(0));
const kutu = () => screen.queryByRole<HTMLTextAreaElement>("textbox");
const yaz = (metin: string) =>
  fireEvent.change(kutu() as HTMLTextAreaElement, { target: { value: metin } });
const enter = async (ek = {}) => {
  fireEvent.keyDown(kutu() as HTMLTextAreaElement, { key: "Enter", ...ek });
  await bekle();
};
const sec = (secim: Record<string, unknown>) =>
  localStorage.setItem("phoenix.sonSecim", JSON.stringify(secim));
const baslatmalar = () =>
  istek.mock.calls
    .map(([biri]) => biri)
    .filter(({ method }) => method === "start_session" || method === "start_scratch_session");

async function ac() {
  render(<AdaUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await bekle();
}
async function sor() {
  await ac();
  act(() => tusaBas());
  await bekle();
}

beforeEach(() => {
  vi.useFakeTimers({ now: SIMDI });
  localStorage.clear();
  localStorage.setItem("phoenix.dil", "tr");
  localStorage.setItem("phoenix.kayitTercihi", "hic");
  oturumlar = [ODYSSEY];
  izinler = { shell_mode: "skip_safe_list", rules: [], computer: "off" } as never;
  istek.mockReset().mockImplementation(async (gelen) => {
    switch (gelen.method) {
      case "list_sessions":
        return { type: "sessions", sessions: oturumlar };
      case "agent_status":
        return {
          type: "agent_status",
          agents: (["claude", "codex", "gemini"] as const).map((agent) => ({
            agent,
            state: { status: "ready", version: "1", login: "subscription" },
          })) as never,
        };
      case "get_permission_settings":
        return { type: "permission_settings", settings: izinler };
      case "set_permission_settings":
        izinler = gelen.params.settings;
        return { type: "accepted" };
      case "list_models":
        return { type: "models", models: [OPUS] };
      case "start_session":
      case "start_scratch_session":
        return { type: "session_started", session_id: "yeni" } as ResponseBody;
      default:
        return { type: "accepted" };
    }
  });
  kabuk.adaYerlestir.mockClear();
  kabuk.anaPencereyiGoster.mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("whether the agent did something", () => {
  it.each([
    ["mcp__phoenix__use_computer", true],
    ["PowerShell", true],
    ["Edit", true],
    ["WebSearch", false],
    ["Read", false],
  ])("%s: %s", (tool, yapti) => {
    const once = { type: "tool_started", tool_use_id: "a", tool: "Write", input: {} };
    const olaylar = [
      { type: "user_message", text: "bir" },
      once,
      { type: "user_message", text: "iki" },
      { ...once, tool },
    ] as Event[];
    expect(isYaptiMi(olaylar)).toBe(yapti);
  });
});

describe("asking on the island", () => {
  it("opens with the key, has the keyboard and closes with the key or Esc", async () => {
    await sor();
    expect(document.activeElement).toBe(kutu());
    expect(kabuk.adaYerlestir.mock.lastCall).toEqual([expect.anything(), "asking"]);

    fireEvent.keyDown(kutu() as HTMLTextAreaElement, { key: "Escape" });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(kutu()).toBeNull();
    expect(kabuk.adaYerlestir.mock.lastCall).toEqual([null, "none"]);

    act(() => tusaBas());
    expect(kutu()).toBeTruthy();
    act(() => tusaBas());
    expect(kutu()).toBeNull();
  });

  it("asks the agent, model and effort of the last chat, without a project", async () => {
    sec({ ajan: "claude", modeller: { claude: OPUS }, cabalar: { "claude opus": "high" } });
    await sor();
    yaz("Yarın hava nasıl?");
    await enter();

    expect(baslatmalar()).toEqual([
      {
        method: "start_scratch_session",
        params: {
          prompt: "Yarın hava nasıl?",
          agent: "claude",
          model: "opus",
          effort: "high",
          definition_id: null,
          choices: { note: { answer: "no" } },
        },
      },
    ]);
  });

  it("starts nothing with an empty question, a new line or half a word", async () => {
    await sor();
    await enter();
    yaz("merhaba");
    await enter({ shiftKey: true });
    await enter({ isComposing: true });

    expect(baslatmalar()).toEqual([]);
  });

  it("starts one chat, though more is written before it is there", async () => {
    await sor();
    yaz("merhaba");
    fireEvent.keyDown(kutu() as HTMLTextAreaElement, { key: "Enter" });
    yaz("bir de şu");
    fireEvent.keyDown(kutu() as HTMLTextAreaElement, { key: "Enter" });
    await bekle();

    expect(baslatmalar()).toHaveLength(1);
    expect(kutu()?.value).toBe("bir de şu");
  });

  it.each(["codex", "gemini"])("starts %s without a project as well", async (ajan) => {
    sec({ ajan });
    await sor();
    yaz("merhaba");
    await enter();

    expect(baslatmalar()).toMatchObject([
      { method: "start_scratch_session", params: { agent: ajan } },
    ]);
  });

  it("says of Codex alone that it can read other files without a project", async () => {
    sec({ ajan: "codex" });
    await sor();
    fireEvent.click(cip("Nerede çalışsın: Projesiz") as HTMLElement);
    expect(screen.getByText(/^Codex .*başka dosyaları sormadan okuyabilir/)).toBeTruthy();
  });

  it("puts an agent that needs a project into the last one", async () => {
    sec({ ajan: "plugin" });
    await sor();
    yaz("merhaba");
    await enter();

    expect(baslatmalar()).toMatchObject([
      { method: "start_session", params: { agent: "plugin", cwd: "C:\\kod\\odyssey" } },
    ]);
  });

  it("says why such an agent cannot be asked while there is no project", async () => {
    oturumlar = [{ ...ODYSSEY, scratch: true }];
    sec({ ajan: "plugin" });
    await sor();
    yaz("merhaba");
    await enter();

    expect(baslatmalar()).toEqual([]);
    expect(screen.getByRole("alert").textContent).toContain("projesiz çalışamaz");
    expect(kutu()?.value).toBe("merhaba");
  });

  it("shows the answer as it comes and takes the next question into the same chat", async () => {
    await sor();
    yaz("Kaç gün var?");
    await enter();
    olay({ type: "user_message", text: "Kaç gün var?" });
    olay({ type: "assistant_typing", text: "Yedi" });
    expect(screen.getByText("Yedi")).toBeTruthy();
    olay({ type: "assistant_typing", text: "Yedi gün" });
    expect(screen.queryByText("Yedi")).toBeNull();
    olay({ type: "assistant_text", text: "Yedi gün var." });
    olay({ type: "turn_finished", is_error: false, context: null });
    expect(screen.getByText("Yedi gün var.")).toBeTruthy();
    expect(screen.getByText("Kaç gün var?")).toBeTruthy();

    yaz("Emin misin?");
    await enter();
    expect(istek).toHaveBeenCalledWith({
      method: "send_message",
      params: { session_id: "yeni", text: "Emin misin?", delivery: "queue" },
    });
    // Only the last answer is here; the chat has them all.
    expect(screen.queryByText("Yedi gün var.")).toBeNull();
  });

  it("shows the answer though the record holds the question in other words", async () => {
    await sor();
    yaz("anahtar sk-gizli");
    await enter();
    olay({ type: "user_message", text: "anahtar ***" });
    olay({ type: "assistant_text", text: "Bunu paylaşma." });

    expect(screen.getByText("Bunu paylaşma.")).toBeTruthy();
    expect(screen.queryByText(/sk-gizli/)).toBeNull();
  });

  it("lets the permission be given where the question was asked", async () => {
    await sor();
    yaz("testleri çalıştır");
    await enter();
    olay({ type: "user_message", text: "testleri çalıştır" });
    olay({
      type: "permission_requested",
      request_id: "i-1",
      fingerprint: "iz",
      tool_use_id: null,
      tool: "Bash",
      input: { command: "pytest -q" },
      risk: "normal",
    });

    expect(screen.getByText("pytest -q", { exact: false })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reddet" }));
    expect(istek).toHaveBeenCalledWith({
      method: "answer_permission",
      params: { request_id: "i-1", fingerprint: "iz", decision: "deny" },
    });
  });

  it("tells of another agent that waits, and lets the user go to it", async () => {
    await sor();
    olay(
      {
        type: "permission_requested",
        request_id: "i-2",
        fingerprint: "iz",
        tool_use_id: null,
        tool: "Bash",
        input: { command: "ls" },
        risk: "normal",
      },
      "s-1",
    );

    fireEvent.click(screen.getByRole("button", { name: "Claude izin istiyor" }));

    expect(kutu()).toBeNull();
    expect(screen.getByRole("button", { name: "Reddet" })).toBeTruthy();
  });

  it("offers every agent and keeps the choice for the next chat", async () => {
    await sor();
    fireEvent.click(screen.getByRole("button", { name: /^Yapay zekâ ve model/ }));
    await bekle();
    fireEvent.click(screen.getByRole("button", { name: /^Gemini/ }));
    await bekle();
    const gemini = within(screen.getByRole("group", { name: /^Gemini/ }));
    fireEvent.click(gemini.getByRole("button", { name: /^Opus 5\.6/ }));
    await bekle();

    const kayit = JSON.parse(localStorage.getItem("phoenix.sonSecim") ?? "{}");
    expect(kayit.ajan).toBe("gemini");
    expect(kayit.modeller.gemini.id).toBe("opus");
  });

  it("records in the vault only when the user says so, where they want to be asked", async () => {
    localStorage.setItem("phoenix.kayitTercihi", "sor");
    await sor();
    fireEvent.click(screen.getByRole("button", { name: "Vault'a kaydedilmez" }));
    yaz("merhaba");
    await enter();

    expect(baslatmalar()).toMatchObject([
      { params: { choices: { note: { answer: "yes", style: { folder: "Sohbetler" } } } } },
    ]);
  });

  it("keeps what was written when the chat cannot start, and says so", async () => {
    const { IstekHatasi } = await import("../protokol/istemci");
    const olagan = istek.getMockImplementation() as typeof istek;
    istek.mockImplementation(async (gelen) => {
      if (gelen.method === "start_scratch_session") {
        throw new IstekHatasi({ code: "internal", message: "olmadı", agent_state: null });
      }
      return olagan(gelen);
    });
    await sor();
    yaz("merhaba");
    await enter();

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(kutu()?.value).toBe("merhaba");
  });

  it("goes when the user turns to another window, unless something was written or asked", async () => {
    await sor();
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    yaz("yarım");
    fireEvent.blur(window);
    act(() => vi.advanceTimersByTime(200));
    expect(kutu()).toBeTruthy();

    yaz("");
    fireEvent.blur(window);
    act(() => vi.advanceTimersByTime(200));
    expect(kutu()).toBeNull();
  });

  it("stays when the keys leave the page only for a moment, as while the window gets them", async () => {
    await sor();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    fireEvent.blur(window);
    fireEvent.focus(window);
    act(() => vi.advanceTimersByTime(200));
    expect(kutu()).toBeTruthy();
  });

  const cip = (ad: string) => screen.queryByRole("button", { name: ad });
  const bilgisayariSec = async (kip: string) => {
    fireEvent.click(cip("Bilgisayarı kullanamaz") as HTMLElement);
    fireEvent.click(cip(kip) as HTMLElement);
    await bekle();
  };

  it("lets the agent use the computer from the box itself, and leaves the other settings as they are now", async () => {
    await sor();
    // Changed in the main window meanwhile.
    izinler = { ...izinler, shell_mode: "ask_always" };
    await bilgisayariSec("Her eylemde sor");

    expect(izinler).toEqual({ shell_mode: "ask_always", rules: [], computer: "ask_every_action" });
    expect(cip("Bilgisayarı kullanabilir")).toBeTruthy();
    expect(cip("Her eylemde sor")).toBeNull();
    expect(kutu()).toBeTruthy();
  });

  it("can be told so in the middle of the chat as well, but not to Codex, which takes it only at its start", async () => {
    await sor();
    yaz("paint aç");
    await enter();
    await bilgisayariSec("Yalnızca riskli olanda sor");
    expect(izinler.computer).toBe("ask_risky_only");

    fireEvent.click(cip("Yeni soru") as HTMLElement);
    sec({ ajan: "codex" });
    fireEvent.click(cip("Kapat (Esc)") as HTMLElement);
    act(() => tusaBas());
    await bekle();
    expect(cip("Bilgisayarı kullanabilir")).toBeTruthy();
    yaz("paint aç");
    await enter();
    expect(cip("Bilgisayarı kullanabilir")).toBeNull();
  });

  it.each(["Bilgisayarı kullanamaz", "Nerede çalışsın: Projesiz"])(
    'tells the window that it is higher while the list of "%s" is open, so that clicks reach it',
    async (ad) => {
      const boy = vi
        .spyOn(HTMLElement.prototype, "offsetHeight", "get")
        .mockImplementation(() => (document.querySelector(".as-yerler") ? 300 : 100));
      await sor();
      await act(() => vi.advanceTimersByTimeAsync(1000));
      const kapali = kabuk.adaYerlestir.mock.lastCall as unknown as [{ height: number }, string];

      fireEvent.click(cip(ad) as HTMLElement);
      const acik = kabuk.adaYerlestir.mock.lastCall as unknown as [{ height: number }, string];

      expect(acik[0].height - kapali[0].height).toBe(200);
      boy.mockRestore();
    },
  );

  it("offers it to no local model, which has no tools", async () => {
    sec({ ajan: "local" });
    await sor();
    expect(cip("Bilgisayarı kullanamaz")).toBeNull();
  });

  it("says so when it could not be changed, and shows what holds", async () => {
    await sor();
    const eski = istek.getMockImplementation() as typeof istek;
    istek.mockImplementation(async (gelen) => {
      if (gelen.method === "set_permission_settings") {
        throw new IstekHatasi({ code: "invalid_request", message: "politika", agent_state: null });
      }
      return eski(gelen);
    });
    await bilgisayariSec("Her eylemde sor");

    expect(screen.getByRole("alert").textContent).toContain("Ayarlar");
    expect(cip("Bilgisayarı kullanamaz")).toBeTruthy();
  });

  it("leads to the chat in Phoenix", async () => {
    await sor();
    yaz("merhaba");
    await enter();
    fireEvent.click(screen.getByRole("button", { name: "Sohbette aç" }));

    expect(localStorage.getItem("phoenix.ada.ac")).toContain('"yeni"');
    expect(kabuk.anaPencereyiGoster).toHaveBeenCalledTimes(1);
    expect(kutu()).toBeNull();
  });
});
