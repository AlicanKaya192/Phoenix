import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { olayEkle } from "./olayEkle";

const olay = (govde: Record<string, unknown>) =>
  ({ seq: 0, session_id: "s", at_ms: 0, ...govde }) as unknown as Event;
const turler = (...olaylar: Event[]) =>
  olaylar
    .reduce<ReadonlyMap<string, readonly Event[]>>(olayEkle, new Map())
    .get("s")
    ?.map(({ type }) => type);

const cevap = olay({ type: "assistant_typing", text: "Mer" });
const cagri = olay({ type: "tool_typing", tool_use_id: "1", tool: "Write", input: {} });

describe("what is still being written", () => {
  it("gives way to the next piece and to the whole of it", () => {
    expect(turler(cevap, cevap)).toEqual(["assistant_typing"]);
    expect(turler(cevap, olay({ type: "assistant_text", text: "Merhaba" }))).toEqual([
      "assistant_text",
    ]);
    expect(turler(cagri, cagri, olay({ type: "tool_started", tool_use_id: "1" }))).toEqual([
      "tool_started",
    ]);
  });

  it("goes with the turn it was written in, and stays for what has nothing to do with it", () => {
    expect(turler(cagri, olay({ type: "quota_updated" }))).toEqual([
      "tool_typing",
      "quota_updated",
    ]);
    for (const type of ["turn_finished", "agent_lost", "session_ended"]) {
      expect(turler(cevap, cagri, olay({ type }))).toEqual([type]);
    }
  });
});
