import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { StepState } from "../protokol/uretilen/StepState";
import { type Ilerleme, type MiniUygulama, type Parca, sohbetDurumu } from "./sohbet";

let seq = 0;
/** An event of session s-1; `at_ms` grows a second per event. */
function olay(govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: "s-1", at_ms: seq * 1000, ...govde } as Event;
}

const mesaj = (text = "başla") => olay({ type: "user_message", text });
const turBitti = (is_error = false) => olay({ type: "turn_finished", is_error, context: null });

function liste(...durumlar: StepState[]): Event {
  return olay({
    type: "progress_updated",
    steps: durumlar.map((state, sira) => ({ text: `adım ${sira + 1}`, state })),
    done: durumlar.filter((state) => state === "done").length,
    total: durumlar.length,
  });
}

function sayfa(title: string, text = "4 geçti", link_removed = false): Event {
  return olay({
    type: "app_shown",
    title,
    page: { style: "", parts: [{ kind: "text", text }] },
    height: 180,
    link_removed,
  });
}

function parcalar(olaylar: Event[]): Parca[] {
  return sohbetDurumu(olaylar).ogeler.flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []));
}

const kartlar = (olaylar: Event[]) =>
  parcalar(olaylar).filter((parca): parca is Ilerleme => parca.tur === "ilerleme");
const uygulamalar = (olaylar: Event[]) =>
  parcalar(olaylar).filter((parca): parca is MiniUygulama => parca.tur === "miniUygulama");

describe("sohbetDurumu: the agent's list", () => {
  it("is one card however often it changes, and adds nothing else to the flow", () => {
    const once = [mesaj(), liste("running", "pending")];
    const sonra = [...once];
    for (let kez = 0; kez < 49; kez += 1) {
      sonra.push(
        olay({ type: "assistant_text", text: `ara söz ${kez}` }),
        liste("done", "running"),
      );
    }
    const son = sonra.at(-1);

    const [kart, ...baska] = kartlar(sonra);

    expect(baska).toEqual([]);
    expect(kart).toMatchObject({ biten: 1, toplam: 2, guncellemeMs: son?.at_ms, suruyor: true });
    expect(sohbetDurumu(sonra).ogeler).toHaveLength(sohbetDurumu(once).ogeler.length);
    expect(parcalar(sonra)[0]).toEqual(kart);
    expect(parcalar(sonra)).toHaveLength(1 + 49);
  });

  it("stays one card when the user writes in the middle of the turn", () => {
    const olaylar = [mesaj(), liste("running"), mesaj("şunu da ekle"), liste("done")];

    expect(kartlar(olaylar)).toHaveLength(1);
    expect(kartlar(olaylar)[0]?.biten).toBe(1);
  });

  it("gets a card of its own in the next turn; the last one stays as it ended", () => {
    const olaylar = [
      mesaj(),
      liste("done", "running"),
      turBitti(),
      mesaj("devam"),
      liste("running", "pending", "pending"),
    ];

    expect(kartlar(olaylar).map(({ biten, toplam, suruyor }) => [biten, toplam, suruyor])).toEqual([
      [1, 2, false],
      [0, 3, true],
    ]);
  });

  it.each([
    ["an error", () => turBitti(true)],
    ["a stop", () => olay({ type: "session_ended", reason: "stopped" })],
  ])("no longer goes on once the turn ended with %s", (_, bitis) => {
    const [kart] = kartlar([mesaj(), liste("running"), bitis()]);

    expect(kart?.suruyor).toBe(false);
  });

  it("does not come back to life when it arrives after the turn", () => {
    const [kart, ...baska] = kartlar([mesaj(), liste("running"), turBitti(), liste("running")]);

    expect(baska).toEqual([]);
    expect(kart?.suruyor).toBe(false);
  });
});

describe("sohbetDurumu: the agent's page", () => {
  it("with the same title takes the earlier one's place in the turn", () => {
    const olaylar = [
      mesaj(),
      sayfa("Testler", "3 geçti", true),
      sayfa("Kapsam"),
      sayfa("Testler", "4 geçti"),
    ];

    const gosterilen = uygulamalar(olaylar);

    expect(gosterilen.map((uygulama) => uygulama.baslik)).toEqual(["Testler", "Kapsam"]);
    expect(gosterilen[0]).toMatchObject({
      sayfa: { parts: [{ kind: "text", text: "4 geçti" }] },
      baglantiCikarildi: false,
      anMs: olaylar.at(-1)?.at_ms,
    });
  });

  it("with the same title is a new one in the next turn", () => {
    const olaylar = [mesaj(), sayfa("Testler"), turBitti(), mesaj(), sayfa("Testler")];

    expect(uygulamalar(olaylar)).toHaveLength(2);
  });

  const cagri = (is_error: boolean) => [
    olay({
      type: "tool_started",
      tool_use_id: "t1",
      tool: "mcp__phoenix__show_app",
      input: { title: "Testler", html: "<b>x</b>" },
    }),
    olay({ type: "tool_finished", tool_use_id: "t1", is_error, output: "" }),
  ];

  it("stands for the call that showed it", () => {
    const [basladi, bitti] = cagri(false) as [Event, Event];

    expect(parcalar([mesaj(), basladi, sayfa("Testler"), bitti]).map((p) => p.tur)).toEqual([
      "miniUygulama",
    ]);
  });

  it("that could not be shown leaves the call in sight", () => {
    const [grup] = parcalar([mesaj(), ...cagri(true)]);

    expect(grup).toMatchObject({
      tur: "araclar",
      araclar: [{ ad: "mcp__phoenix__show_app", bitti: true, hatali: true }],
    });
  });
});
