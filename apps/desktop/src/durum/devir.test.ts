import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { devirSonucu, sonBitenCevap } from "./devir";
import { sohbetDurumu } from "./sohbet";

let seq = 0;
function olay(govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: "s-1", at_ms: seq * 1000, ...govde } as Event;
}
const metin = (text: string) => olay({ type: "assistant_text", text });
const turBitti = () => olay({ type: "turn_finished", is_error: false, context: null });
const alindi = (kimlik: string, note = "düzelt") =>
  olay({
    type: "handoff_received",
    handoff_id: kimlik,
    from_session_id: "s-0",
    from_agent: "codex",
    note,
    shared: "Sorun burada.",
  });
const teslim = (kimlik: string) => olay({ type: "handoff_delivered", handoff_id: kimlik });

describe("sonBitenCevap", () => {
  it("is the last text of the last turn that finished", () => {
    expect(sonBitenCevap([metin("bakıyorum"), metin("bitti"), turBitti()])).toBe("bitti");
  });

  it("leaves out a turn that still runs", () => {
    expect(sonBitenCevap([metin("bitti"), turBitti(), metin("yarım")])).toBe("bitti");
    expect(sonBitenCevap([metin("yarım")])).toBeNull();
  });

  it("keeps the earlier reply when a later turn said nothing", () => {
    expect(sonBitenCevap([metin("bitti"), turBitti(), turBitti()])).toBe("bitti");
  });
});

describe("devirSonucu", () => {
  it("is unknown until the receiver's record is here", () => {
    expect(devirSonucu([], "h-1")).toBeNull();
  });

  it("waits, then is delivered at the time it reached the agent", () => {
    const bekleyen = [alindi("h-1")];
    const ulasan = teslim("h-1");

    expect(devirSonucu(bekleyen, "h-1")).toMatchObject({ durum: "bekliyor", not: "düzelt" });
    expect(devirSonucu([...bekleyen, ulasan], "h-1")).toMatchObject({
      durum: "teslim",
      teslimMs: ulasan.at_ms,
    });
  });

  it("tells whether a stopped session was continued for it", () => {
    const basladi = olay({ type: "session_started", agent: "codex", cwd: "C:/x" });
    const bitti = olay({ type: "session_ended", reason: "stopped" });

    expect(devirSonucu([basladi, alindi("h-1"), teslim("h-1")], "h-1")?.surduruldu).toBe(false);
    expect(devirSonucu([basladi, bitti, alindi("h-2"), teslim("h-2")], "h-2")?.surduruldu).toBe(
      true,
    );
  });

  it("does not mix up two handoffs", () => {
    const kayit = [
      alindi("h-1"),
      alindi("h-2"),
      olay({ type: "handoff_failed", handoff_id: "h-1" }),
    ];

    expect(devirSonucu(kayit, "h-1")?.durum).toBe("hata");
    expect(devirSonucu(kayit, "h-2")?.durum).toBe("bekliyor");
  });
});

describe("sohbetDurumu: handoffs", () => {
  it("shows work this session handed over, to whom and when", () => {
    const giden = olay({
      type: "handoff_sent",
      handoff_id: "h-1",
      to_session_id: "s-9",
      to_agent: "codex",
    });

    expect(sohbetDurumu([metin("bitti"), turBitti(), giden]).ogeler.at(-1)).toEqual({
      tur: "gidenDevir",
      kimlik: giden.seq,
      devirKimligi: "h-1",
      kimden: "claude",
      kime: "codex",
      alici: "s-9",
      anMs: giden.at_ms,
    });
  });

  it("holds received work above the composer until it reaches the agent", () => {
    const sirada = [
      alindi("h-1"),
      olay({
        type: "message_queued",
        message_id: "m-1",
        text: "[Phoenix] Your teammate…",
        handoff_id: "h-1",
      }),
    ];
    const once = sohbetDurumu(sirada);
    const sonra = sohbetDurumu([...sirada, teslim("h-1"), metin("başlıyorum")]);

    expect(once.kuyruk).toEqual([]);
    expect(once.ogeler).toEqual([]);
    expect(once.bekleyenDevirler).toMatchObject([
      { devirKimligi: "h-1", kimden: "codex", gonderen: "s-0", not: "düzelt" },
    ]);
    expect(sonra.bekleyenDevirler).toEqual([]);
    expect(sonra.turSuruyor).toBe(true);
    expect(sonra.ogeler.map((oge) => oge.tur)).toEqual(["gelenDevir", "ajan"]);
    expect(sonra.ogeler[0]).toMatchObject({ not: "düzelt", cevap: "Sorun burada." });
  });

  it("never shows the framed text while the work waits for a turn slot", () => {
    const durum = sohbetDurumu([
      alindi("h-1"),
      olay({ type: "turn_waiting", text: "[Phoenix] …", reason: "capacity", handoff_id: "h-1" }),
    ]);

    expect(durum.kuyruk).toEqual([]);
    expect(durum.bekleyenDevirler).toHaveLength(1);
  });

  it("drops work that never arrived", () => {
    const durum = sohbetDurumu([
      alindi("h-1"),
      olay({ type: "handoff_failed", handoff_id: "h-1" }),
    ]);

    expect(durum.bekleyenDevirler).toEqual([]);
    expect(durum.ogeler).toEqual([]);
  });
});
