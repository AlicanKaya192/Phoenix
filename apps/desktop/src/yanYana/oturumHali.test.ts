import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { oturumHali } from "./oturumHali";

let seq = 0;
function olay(govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: "s", at_ms: seq, ...govde } as Event;
}

const basladi = () => olay({ type: "session_started", agent: "claude", model: null });
const mesaj = () => olay({ type: "user_message", text: "yap" });
const turBitti = () => olay({ type: "turn_finished", is_error: false, context: null });
const izin = (kimlik = "p", parmakIzi = "f") =>
  olay({ type: "permission_requested", request_id: kimlik, fingerprint: parmakIzi });
const cevap = (kimlik = "p") => olay({ type: "permission_resolved", request_id: kimlik });
const bitti = () => olay({ type: "session_ended", reason: "stopped" });

describe("what a session does", () => {
  it("is known only for a stopped session before its record is here", () => {
    expect(oturumHali([], true)).toBeNull();
    expect(oturumHali([], false)).toBe("bitti");
  });

  it("follows its turns", () => {
    expect(oturumHali([basladi()], true)).toBe("bosta");
    expect(oturumHali([basladi(), mesaj()], true)).toBe("calisiyor");
    expect(oturumHali([basladi(), mesaj(), turBitti()], true)).toBe("bosta");
  });

  it("waits for the user while any approval or value is open", () => {
    const iki = [basladi(), mesaj(), izin("a"), izin("b"), cevap("a")];
    expect(oturumHali(iki, true)).toBe("onay");
    expect(oturumHali([...iki, cevap("b")], true)).toBe("calisiyor");
    const sir = [basladi(), mesaj(), olay({ type: "secret_requested", request_id: "s" })];
    expect(oturumHali(sir, true)).toBe("onay");
    expect(oturumHali([...sir, olay({ type: "secret_resolved", request_id: "s" })], true)).toBe(
      "calisiyor",
    );
  });

  it("waits for the user while the agent's question is open", () => {
    const soru = [basladi(), mesaj(), olay({ type: "question_asked", request_id: "q" })];
    expect(oturumHali(soru, true)).toBe("onay");
    const cevapli = [...soru, olay({ type: "question_answered", request_id: "q" })];
    expect(oturumHali(cevapli, true)).toBe("calisiyor");
  });

  it("does not wait for a request a rule settles", () => {
    expect(oturumHali([basladi(), mesaj(), izin("a", "")], true)).toBe("calisiyor");
  });

  it("waits in line until its message reaches the agent", () => {
    const sirada = [basladi(), olay({ type: "turn_waiting", text: "yap", reason: "limit" })];
    expect(oturumHali(sirada, true)).toBe("sira");
    expect(oturumHali([...sirada, mesaj()], true)).toBe("calisiyor");
  });

  it("says when everything was stopped", () => {
    const askida = [basladi(), mesaj(), olay({ type: "agent_suspended" })];
    expect(oturumHali(askida, true)).toBe("askida");
    expect(oturumHali([...askida, olay({ type: "agent_resumed" })], true)).toBe("calisiyor");
  });

  it("is over once the session ends, even with a card left open, and goes on when continued", () => {
    const biten = [basladi(), mesaj(), izin(), bitti()];
    expect(oturumHali(biten, true)).toBe("bitti");
    // The list is older than the events here: it still says the session stopped.
    expect(oturumHali([...biten, basladi()], false)).toBe("bosta");
  });
});
