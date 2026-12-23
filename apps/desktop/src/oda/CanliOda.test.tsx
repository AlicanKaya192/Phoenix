import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { BoardCard } from "../protokol/uretilen/BoardCard";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { CanliOda } from "./CanliOda";

const oturum = (kimlik: string, cwd: string): SessionSummary => ({
  session_id: kimlik,
  title: `iş ${kimlik}`,
  cwd,
  agent: "claude",
  started_at_ms: 0,
  last_event_at_ms: 0,
  running: true,
});

let seq = 0;
const olay = (kimlik: string, govde: Record<string, unknown>): Event => {
  seq += 1;
  return { seq, session_id: kimlik, at_ms: seq, ...govde } as Event;
};

const bekleyen = (kimlik: string, ad: string): [string, Event[]] => [
  kimlik,
  [
    olay(kimlik, { type: "definition_chosen", definition_id: ad, name: ad }),
    olay(kimlik, { type: "user_message", text: "başla" }),
    olay(kimlik, {
      type: "permission_requested",
      request_id: `istek-${kimlik}`,
      fingerprint: `iz-${kimlik}`,
      tool_use_id: null,
      tool: "Bash",
      input: { command: `komut-${kimlik}` },
      risk: "normal",
    }),
  ],
];

describe("the task board's tab", () => {
  const odayiAc = () => {
    const klasorler: string[] = [];
    const istek = async (gelen: Request): Promise<ResponseBody> => {
      if (gelen.method === "board" && gelen.params.request.kind === "cards") {
        const { folder } = gelen.params.request;
        klasorler.push(folder);
        const kart: BoardCard = {
          id: `kart-${folder}`,
          lane: "todo",
          title: `${folder} işi`,
          details: "",
          label: "",
          session_id: null,
          worker: null,
          branch: null,
        };
        return { type: "board", reply: { kind: "cards", cards: [kart] } };
      }
      return { type: "agent_limits", limits: { max_running_turns: 4 }, paused: false };
    };
    const oda = (klasor: string | null) => (
      <CanliOda
        cekirdek={{ istek, olaylariTamamla: async () => {} }}
        proje={klasor}
        klasor={klasor}
        oturumlar={[]}
        olaylar={new Map()}
        onListeyiYenile={async () => {}}
        onKapat={() => {}}
        izinYanitla={async () => {}}
        simdi={() => new Date(1_000)}
      />
    );
    const { rerender } = render(oda("C:/kod/odyssey"));
    return { klasorler, gec: (klasor: string | null) => rerender(oda(klasor)) };
  };

  it("is read only once it is opened, and never shows another project's cards", async () => {
    const { klasorler, gec } = odayiAc();
    expect(klasorler).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Görev panosu" }));
    expect(await screen.findByRole("button", { name: "C:/kod/odyssey işi" })).toBeTruthy();

    gec("C:/kod/tez");
    // Not even until the other project's cards have come.
    expect(screen.queryByRole("button", { name: "C:/kod/odyssey işi" })).toBeNull();
    expect(await screen.findByRole("button", { name: "C:/kod/tez işi" })).toBeTruthy();
    expect(klasorler).toEqual(["C:/kod/odyssey", "C:/kod/tez"]);

    gec(null);
    expect(screen.queryByRole("button", { name: "C:/kod/tez işi" })).toBeNull();
    expect(screen.getByText(/önce bir proje klasörü seç/)).toBeTruthy();
  });
});

describe("the live team map", () => {
  it("groups the sessions by folder and answers for the session on the map", async () => {
    const izinYanitla = vi.fn(async () => {});
    render(
      <CanliOda
        cekirdek={{
          istek: async (): Promise<ResponseBody> => ({
            type: "agent_limits",
            limits: { max_running_turns: 4 },
            paused: false,
          }),
          olaylariTamamla: async () => {},
        }}
        proje="odyssey"
        klasor={null}
        oturumlar={[
          oturum("s-1", "C:\\kod\\odyssey"),
          oturum("s-2", "C:/kod/tez"),
          oturum("s-3", "C:/kod/odyssey/"),
        ]}
        olaylar={
          new Map([bekleyen("s-1", "Yazar"), bekleyen("s-2", "Yazar"), bekleyen("s-3", "Testçi")])
        }
        onListeyiYenile={async () => {}}
        onKapat={() => {}}
        izinYanitla={izinYanitla}
        simdi={() => new Date(1_000)}
      />,
    );
    // All three wait for the user; the header must not call that work.
    expect(screen.getByText("canlı · 0 ajan çalışıyor")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Ekip" }));
    expect(screen.getByRole("button", { name: /^odyssey projesini aç, 2 ajan/ })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: /^tez projesini aç, 1 ajan/ }));
    const yazarlar = () => screen.getAllByRole("button", { name: /^Yazar/ });
    // The other project's agent leaves, then this one's name comes into sight.
    await waitFor(
      () => {
        expect(yazarlar()).toHaveLength(1);
        expect(yazarlar()[0]?.style.opacity).toBe("1");
      },
      { timeout: 4_000 },
    );
    await userEvent.click(screen.getByRole("button", { name: /^Yazar/ }));
    const panel = within(screen.getByRole("complementary"));
    expect(panel.getByText("komut-s-2")).toBeTruthy();
    await userEvent.click(panel.getByRole("button", { name: /Evet, bir kez/ }));

    expect(izinYanitla).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ istekKimligi: "istek-s-2", parmakIzi: "iz-s-2" }),
      "allow_once",
    );
  });
});
