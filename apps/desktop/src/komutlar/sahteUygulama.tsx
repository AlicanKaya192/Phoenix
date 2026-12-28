import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { AdaSaglayici } from "../ada/AdaSaglayici";
import { VARSAYILAN_ADA } from "../ada/adaAyari";
import { type Dil, DilBaglami } from "../dil/dil";
import { LISTE, ONERI } from "../hafiza/ornekHafiza";
import { IstekHatasi } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliUygulama, type Cekirdek } from "../uygulama/CanliUygulama";
import type { Kabuk } from "../uygulama/kabuk";
import { SahteVault } from "../vault/sahteVault";

// The live window over a scripted core, for the tests of the commands.

const SIMDI = new Date(2026, 11, 22, 10, 0);
const KLASOR = "C:/kod/odyssey";
export const BASLIK = "Geri tuşu";
export const IKINCI = "Şema işi";
export const VAULT_NOTU = "ilk";

let seq = 0;
export function olay(oturum: string, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: SIMDI.getTime(), ...govde } as Event;
}

const ozet = (
  session_id: string,
  title: string,
  agent: SessionSummary["agent"],
): SessionSummary => ({
  session_id,
  title,
  cwd: KLASOR,
  agent,
  started_at_ms: SIMDI.getTime(),
  last_event_at_ms: SIMDI.getTime(),
  running: false,
});

/**
 * A permission, a question, a secret, a plan and a memory that wait for the user, and a draft of
 * settings nobody has saved, all in one session.
 */
export const BEKLEYEN_KARTLAR: Record<string, unknown>[] = [
  {
    type: "permission_requested",
    request_id: "izin-1",
    fingerprint: "p-1",
    tool_use_id: null,
    tool: "Bash",
    input: { command: "rm -rf dist" },
    risk: "destructive",
    session_scope: "rm *",
    project_scope: "rm *",
  },
  {
    type: "question_asked",
    request_id: "soru-1",
    fingerprint: "p-2",
    tool_use_id: null,
    questions: [
      {
        question: "Hangisi?",
        header: "Seçim",
        options: [
          { label: "Bir", description: "" },
          { label: "İki", description: "" },
        ],
        multi_select: false,
      },
    ],
  },
  {
    type: "secret_requested",
    request_id: "sir-1",
    fingerprint: "p-3",
    command: "deploy",
    names: ["ANAHTAR"],
  },
  {
    type: "plan_proposed",
    request_id: "plan-1",
    fingerprint: "p-4",
    note: null,
    lines: [{ text: "Bir", paths: ["a.py"], mark: "new" }],
  },
  { type: "memory_proposed", memory_id: ONERI.id },
  {
    type: "settings_drafted",
    draft_id: "taslak-1",
    fingerprint: "p-5",
    rows: [{ kind: "change", to: { setting: "theme", value: "dark" } }],
  },
];

export class SahteCekirdek implements Cekirdek {
  readonly istekler: Request[] = [];
  oturumlar = [ozet("s-1", BASLIK, "claude"), ozet("s-2", IKINCI, "codex")];
  readonly vault = new SahteVault({ [`${VAULT_NOTU}.md`]: "metin" });
  planKapisiOlmaz = false;
  #dinleyici: ((olay: Event) => void) | null = null;

  baslat = async () => {};

  istek = async (istek: Request): Promise<ResponseBody> => {
    this.istekler.push(istek);
    if (istek.method.includes("vault")) {
      return this.vault.istek(istek);
    }
    switch (istek.method) {
      case "list_sessions":
        // Another list each time, as the core gives it.
        return { type: "sessions", sessions: [...this.oturumlar] };
      case "agent_status":
        return {
          type: "agent_status",
          agents: [
            { agent: "claude", state: { status: "ready" }, version: null },
            { agent: "codex", state: { status: "ready" }, version: null },
            { agent: "gemini", state: { status: "ready" }, version: null },
          ],
        };
      case "list_agent_history":
        return { type: "agent_history", entries: [] };
      case "get_workspace_settings":
        return {
          type: "workspace_settings",
          settings: {
            worktree_per_session: false,
            moving_chats_on: true,
            skill_suggestions_on: false,
          },
        };
      case "get_agent_limits":
        return { type: "agent_limits", limits: { max_running_turns: 4 }, paused: false };
      case "mcp":
        return { type: "mcp", reply: { kind: "servers", servers: [] } };
      case "plugins":
        return { type: "plugins", reply: { kind: "plugins", plugins: [] } };
      case "memory":
        return {
          type: "memory",
          reply:
            istek.params.request.ask === "of_session"
              ? { reply: "entries", entries: [ONERI] }
              : { reply: "listing", listing: LISTE },
        };
      case "list_checkpoints":
        return { type: "checkpoints", checkpoints: [] };
      case "project_changes":
        return { type: "project_changes", changes: null };
      case "scratch_folder":
        return { type: "scratch_folder", path: "C:/gecici/phoenix-session-1" };
      case "get_session_tree":
        return { type: "session_tree", tree: { branches: [], lineage: [] } };
      case "set_plan_gate":
        if (this.planKapisiOlmaz) {
          throw new IstekHatasi({ code: "internal", message: "refused", agent_state: null });
        }
        this.yayinla(istek.params.session_id, { type: "plan_gate_changed", on: istek.params.on });
        return { type: "accepted" };
      case "fork_session":
        this.oturumlar = [
          ...this.oturumlar,
          { ...ozet("s-catal", BASLIK, "claude"), forked_from: istek.params.session_id },
        ];
        return { type: "session_started", session_id: "s-catal" };
      default:
        return { type: "accepted" };
    }
  };

  olaylariDinle(dinleyici: (olay: Event) => void): () => void {
    this.#dinleyici = dinleyici;
    return () => {};
  }

  olaylariTamamla = async () => {};

  yayinla(oturum: string, ...govdeler: Record<string, unknown>[]): void {
    act(() => {
      for (const govde of govdeler) {
        this.#dinleyici?.(olay(oturum, govde));
      }
    });
  }
}

const kabuk: Kabuk = {
  cekirdekBaglantisi: async () => ({ port: 1, token: "t" }),
  klasorSec: async () => "C:/kod/yeni-klasor",
  disaridaAc: async () => {},
  acilistaBaslat: async () => false,
  acilistaBaslatAyarla: async () => {},
  girisTerminaliAc: async () => {},
  discordDurumu: async () => {},
  pencereDurumu: async () => ({ kendiCercevesi: true, kaplamis: false }),
  onizleme: {
    ac: async () => {},
    yanitla: async () => {},
    yerlestir: async () => {},
    yenile: async () => {},
    ogeSec: async () => {},
    isaretle: async () => {},
    goruntu: async () => null,
    kapat: async () => {},
  },
  terminal: {
    ac: () => new Promise(() => {}),
    yaz: async () => {},
    boyutla: async () => {},
    cizildi: async () => {},
    calisanlar: async () => [],
    kapat: async () => {},
  },
  pencereyiKucult: async () => {},
  pencereyiKapla: async () => {},
  pencereyiKapat: async () => {},
};

export const kenar = () => within(screen.getByRole("complementary"));
export const yazmaKutusu = () =>
  screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });

export async function uygulamayiAc<C extends SahteCekirdek = SahteCekirdek>(
  dil: Dil = "tr",
  /** Puts the app in what applies its look; without it nothing does. */
  sar: (uygulama: ReactNode) => ReactNode = (uygulama) => uygulama,
  cekirdek: C = new SahteCekirdek() as C,
): Promise<C> {
  render(
    <DilBaglami value={dil}>
      <AdaSaglayici
        kabuk={{ adaAyarla: async () => {}, adaSorTusu: async () => "held" }}
        ilkAyar={VARSAYILAN_ADA}
        kaydet={() => {}}
      >
        {sar(<CanliUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />)}
      </AdaSaglayici>
    </DilBaglami>,
  );
  // The sidebar lists only the side its switch stands on.
  await screen.findAllByText(new RegExp(`^(?:${BASLIK}|${IKINCI})$`));
  return cekirdek;
}

export async function oturumuAc(baslik = BASLIK): Promise<void> {
  await userEvent.click(kenar().getByRole("button", { name: new RegExp(`^${baslik}`) }));
}

/** Lets answers that are on their way arrive. */
export async function durul(): Promise<void> {
  await act(async () => {
    await new Promise((tamam) => setTimeout(tamam, 20));
  });
}
