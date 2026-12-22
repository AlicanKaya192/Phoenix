import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { Event } from "../protokol/uretilen/Event";
import type { ProjectChanges } from "../protokol/uretilen/ProjectChanges";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "./CanliUygulama";
import type { Kabuk } from "./kabuk";

const SIMDI = new Date(2026, 11, 18, 10, 0);
// The folder picker and the core may write one folder in two ways.
const PROJE = "C:/kod/odyssey";
const worktree = (ad: string) => String.raw`C:\kod\odyssey\.wt${"\\"}${ad}`;

const oturum = (kimlik: string, baslik: string, cwd: string): SessionSummary => ({
  session_id: kimlik,
  title: baslik,
  cwd,
  agent: "claude",
  started_at_ms: SIMDI.getTime(),
  last_event_at_ms: SIMDI.getTime(),
  running: true,
});

const OTURUMLAR = [
  oturum("s-1", "Geri tuşu", worktree("geri-tusu")),
  oturum("s-2", "Sürüm notu", worktree("surum-notu")),
  oturum("s-3", "Şema", PROJE),
  oturum("s-4", "Tez", "C:/kod/tez"),
];

const dosya = (path: string): ChangedFile => ({
  path,
  old_path: null,
  kind: "modified",
  added: 1,
  removed: 0,
  binary: false,
  hidden: false,
});
const DEGISIKLIKLER: ProjectChanges = {
  root: worktree("geri-tusu"),
  branch: "phoenix/is",
  base: "main",
  ahead: 0,
  behind: 0,
  files: [dosya("app/ana.py"), dosya("app/geri.py")],
};

const kayit = (kimlik: string, cwd: string): Event[] =>
  [
    { type: "session_started", agent: "claude", cwd, model: null },
    { type: "user_message", text: "başla" },
    { type: "assistant_text", text: "Bitti." },
    { type: "turn_finished", is_error: false, context: null },
  ].map((olay, sira) => ({ seq: sira + 1, session_id: kimlik, at_ms: 0, ...olay }) as Event);

function sahteCekirdek(): Cekirdek {
  let dinleyici: (olay: Event) => void = () => {};
  const verilenler = new Set<string>();
  return {
    baslat: async () => {},
    olaylariDinle: (yeni) => {
      dinleyici = yeni;
      return () => {};
    },
    olaylariTamamla: async (kimlik) => {
      const bulunan = OTURUMLAR.find((aday) => aday.session_id === kimlik);
      if (bulunan && !verilenler.has(kimlik)) {
        verilenler.add(kimlik);
        act(() => {
          for (const olay of kayit(kimlik, bulunan.cwd)) {
            dinleyici(olay);
          }
        });
      }
    },
    istek: async (istek: Request): Promise<ResponseBody> => {
      switch (istek.method) {
        case "list_sessions":
          return { type: "sessions", sessions: OTURUMLAR };
        case "agent_status":
          return {
            type: "agent_status",
            agents: [{ agent: "claude", state: { status: "ready" }, version: null }],
          };
        case "agent_quota":
          return { type: "agent_quota", quotas: [] };
        case "list_agent_history":
          return { type: "agent_history", entries: [] };
        case "project_changes":
          return { type: "project_changes", changes: DEGISIKLIKLER };
        case "file_difference":
          return {
            type: "file_difference",
            difference: {
              file: dosya(istek.params.path),
              truncated: false,
              hunks: [
                {
                  old_start: 0,
                  old_count: 0,
                  new_start: 1,
                  new_count: 1,
                  heading: "",
                  lines: [
                    {
                      old_line: null,
                      new_line: 1,
                      kind: "added",
                      text: `yeni: ${istek.params.path}`,
                    },
                  ],
                },
              ],
            },
          };
        case "list_worktrees":
          return { type: "worktrees", worktrees: [] };
        case "search_sessions":
          return {
            type: "search_results",
            results: OTURUMLAR.map(({ session_id }) => ({
              session_id,
              seq: 1,
              at_ms: SIMDI.getTime(),
              snippet: [{ text: "başla", hit: true }],
            })),
            in_agent_history: [],
          };
        default:
          return { type: "accepted" };
      }
    },
  };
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

const kenar = () => within(screen.getByRole("complementary"));

async function oturumuAc(): Promise<void> {
  await userEvent.click(await kenar().findByRole("button", { name: /^Geri tuşu/ }));
}

beforeEach(() => {
  localStorage.clear();
  render(<CanliUygulama cekirdek={sahteCekirdek()} kabuk={KABUK} simdi={() => SIMDI} />);
});

describe("a session that works in a worktree of its own", () => {
  it("is called after its project, not after the worktree", async () => {
    await oturumuAc();

    expect(await screen.findByText(/^odyssey · izin/)).toBeTruthy();
    expect(screen.queryByText(/geri-tusu/)).toBeNull();
  });

  it("opens a file of the control room in the chat's own difference", async () => {
    await oturumuAc();
    await userEvent.click(screen.getByRole("button", { name: "Kontrol odası" }));
    await userEvent.click(screen.getByRole("button", { name: "Dosyalar" }));
    await userEvent.click(await screen.findByRole("button", { name: /^app\/geri\.py/ }));

    await userEvent.click(screen.getByRole("button", { name: "Farkı aç" }));

    expect(await screen.findByText("yeni: app/geri.py")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sohbete dön" })).toBeTruthy();
  });

  it("stands with the project's other sessions on the team map", async () => {
    await oturumuAc();
    await userEvent.click(screen.getByRole("button", { name: "Kontrol odası" }));
    expect(screen.getByText("odyssey")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Ekip" }));

    expect(
      await screen.findByRole("button", { name: /^odyssey projesini aç, 3 ajan/ }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /^tez projesini aç, 1 ajan/ })).toBeTruthy();
  });

  it("can hand its work to the project's sessions in other worktrees", async () => {
    await oturumuAc();
    await userEvent.click((await screen.findAllByRole("button", { name: "Devret" }))[0] as Element);

    const pencere = within(screen.getByRole("dialog", { name: "İşi devret" }));
    expect(pencere.getAllByText(/odyssey/).length).toBeGreaterThan(0);
    expect(pencere.getByRole("radio", { name: /^Sürüm notu/ })).toBeTruthy();
    expect(pencere.getByRole("radio", { name: /^Şema/ })).toBeTruthy();
    expect(pencere.queryByRole("radio", { name: /^Tez/ })).toBeNull();
  });

  it("is found when the search is narrowed to the project", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Klasör seç" }));
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "başla");
    const pencere = within(screen.getByRole("dialog", { name: "Ara" }));
    await waitFor(() => expect(pencere.getAllByRole("option")).toHaveLength(4));

    await userEvent.click(pencere.getByRole("button", { name: "odyssey" }));

    const basliklar = pencere
      .getAllByRole("option")
      .map((satir) => satir.querySelector("b")?.textContent);
    expect(basliklar.sort()).toEqual(["Geri tuşu", "Sürüm notu", "Şema"]);
  });
});
