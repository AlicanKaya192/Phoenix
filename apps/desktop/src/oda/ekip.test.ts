import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { bekleyenKartlar, ekipKenarlari, KULLANICI, sonMesajlar } from "./ekip";

let seq = 0;
function olay(oturum: string, anMs: number, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: anMs, ...govde } as Event;
}

function oturum(kimlik: string, ajan: "claude" | "codex"): SessionSummary {
  return {
    session_id: kimlik,
    title: "iş",
    cwd: "C:/kod",
    agent: ajan,
    started_at_ms: 0,
    last_event_at_ms: 0,
    running: true,
  };
}

function devir(kimlik: string, kimden: string, kime: string, anMs: number, note: string): Event[] {
  return [
    olay(kimden, anMs, {
      type: "handoff_sent",
      handoff_id: kimlik,
      to_session_id: kime,
      to_agent: "codex",
    }),
    olay(kime, anMs, {
      type: "handoff_received",
      handoff_id: kimlik,
      from_session_id: kimden,
      from_agent: "claude",
      note,
      shared: null,
    }),
  ];
}

function kayit(...olaylar: Event[]): Map<string, Event[]> {
  const gruplar = new Map<string, Event[]>();
  for (const aday of olaylar) {
    gruplar.set(aday.session_id, [...(gruplar.get(aday.session_id) ?? []), aday]);
  }
  return gruplar;
}

const OTURUMLAR = [oturum("a", "claude"), oturum("b", "codex"), oturum("c", "claude")];

describe("the team graph's edges", () => {
  it("draws the user's work and counts the handoffs of each direction", () => {
    const olaylar = kayit(
      olay("a", 1, { type: "user_message", text: "başla" }),
      olay("a", 2, { type: "user_message", text: "devam" }),
      ...devir("h1", "a", "b", 3, "yaz"),
      ...devir("h2", "a", "b", 4, "düzelt"),
      ...devir("h3", "b", "a", 5, "bitti"),
    );

    expect(ekipKenarlari(["a", "b", "c"], olaylar)).toEqual([
      { kimden: KULLANICI, kime: "a", tur: "gorev", sayi: 2 },
      { kimden: "a", kime: "b", tur: "devir", sayi: 2, hal: "yolda" },
      { kimden: "b", kime: "a", tur: "devir", sayi: 1, hal: "yolda" },
    ]);
  });

  it("say how the latest handoff between two agents went", () => {
    const hal = (...olaylar: Event[]) =>
      ekipKenarlari(["a", "b"], kayit(...olaylar)).map((kenar) =>
        kenar.tur === "devir" ? kenar.hal : null,
      );
    const bitti = (type: "handoff_delivered" | "handoff_failed", handoff_id: string) =>
      olay("b", 5, { type, handoff_id });
    const ilk = devir("h1", "a", "b", 1, "yaz");
    const ikinci = devir("h2", "a", "b", 6, "düzelt");

    expect(hal(...ilk, bitti("handoff_delivered", "h1"))).toEqual(["teslim"]);
    expect(hal(...ilk, bitti("handoff_failed", "h1"))).toEqual(["hata"]);
    expect(hal(...ilk, bitti("handoff_delivered", "h1"), ...ikinci)).toEqual(["yolda"]);
  });

  it("leaves out handoffs with an agent that no longer runs", () => {
    const olaylar = kayit(...devir("h1", "a", "b", 1, "yaz"));

    expect(ekipKenarlari(["a"], olaylar)).toEqual([]);
    expect(ekipKenarlari(["b"], olaylar)).toEqual([]);
  });
});

describe("an agent's last messages", () => {
  it("are the latest three, with the user as null and a handoff from both sides", () => {
    const olaylar = kayit(
      olay("a", 1, { type: "user_message", text: "eski" }),
      olay("a", 2, { type: "user_message", text: "başla" }),
      olay("a", 3, { type: "assistant_text", text: "bakıyorum" }),
      ...devir("h1", "a", "b", 4, "testi yaz"),
    );

    expect(sonMesajlar("a", OTURUMLAR, olaylar)).toMatchObject([
      { kimden: null, kime: "Claude", metin: "başla" },
      { kimden: "Claude", kime: null, metin: "bakıyorum" },
      { kimden: "Claude", kime: "Codex", metin: "testi yaz" },
    ]);
    expect(sonMesajlar("b", OTURUMLAR, olaylar)).toMatchObject([
      { kimden: "Claude", kime: "Codex", metin: "testi yaz" },
    ]);
  });

  it("name an agent as the user named it", () => {
    const olaylar = kayit(
      olay("a", 1, { type: "definition_chosen", definition_id: "d", name: "Planlayıcı" }),
      ...devir("h1", "a", "b", 2, "yaz"),
    );

    expect(sonMesajlar("b", OTURUMLAR, olaylar)[0]?.kimden).toBe("Planlayıcı");
  });

  it("hold what came from the project's room, from the user and from an agent", () => {
    const odadan = (from: unknown, text: string) =>
      olay("b", 3, { type: "room_received", handoff_id: text, from, text, limit: null });
    const planlayici = { session_id: "a", name: "Planlayıcı", agent: "claude" };
    const olaylar = kayit(
      odadan({ kind: "user" }, "başlayın"),
      odadan({ kind: "agent", member: planlayici }, "testi yaz"),
    );

    expect(sonMesajlar("b", OTURUMLAR, olaylar)).toMatchObject([
      { kimden: null, kime: "Codex", metin: "başlayın" },
      { kimden: "Planlayıcı", kime: "Codex", metin: "testi yaz" },
    ]);
  });
});

describe("an agent's open cards", () => {
  it("are the approvals and secrets nobody has answered", () => {
    const istek = (kimlik: string) =>
      olay("a", 1, {
        type: "permission_requested",
        request_id: kimlik,
        fingerprint: "f",
        tool_use_id: null,
        tool: "Bash",
        input: { command: kimlik },
        risk: "normal",
      });
    const olaylar = [
      istek("p-1"),
      olay("a", 2, {
        type: "permission_resolved",
        request_id: "p-1",
        decision: "deny",
        source: "user",
      }),
      istek("p-2"),
      olay("a", 3, {
        type: "secret_requested",
        request_id: "g-1",
        fingerprint: "f",
        command: "npm publish",
        names: ["T"],
      }),
      olay("a", 4, {
        type: "question_asked",
        request_id: "q-1",
        fingerprint: "f",
        questions: [],
      }),
    ];

    expect(bekleyenKartlar(olaylar, "claude")).toMatchObject([
      { tur: "izin", istekKimligi: "p-2" },
      { tur: "sir", istekKimligi: "g-1" },
      { tur: "soru", istekKimligi: "q-1" },
    ]);
  });

  it("are gone once the session has ended", () => {
    const olaylar = [
      olay("a", 1, {
        type: "secret_requested",
        request_id: "g-1",
        fingerprint: "f",
        command: "npm publish",
        names: ["T"],
      }),
      olay("a", 2, { type: "session_ended", reason: "stopped" }),
    ];

    expect(bekleyenKartlar(olaylar, "claude")).toEqual([]);
  });
});
