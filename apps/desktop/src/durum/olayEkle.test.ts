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

describe("a reply that is still being written", () => {
  it("gives way to the next piece, to the whole of it and to the turn's end", () => {
    expect(turler(cevap, cevap)).toEqual(["assistant_typing"]);
    for (const type of ["assistant_text", "turn_finished", "agent_lost", "session_ended"]) {
      expect(turler(cevap, olay({ type }))).toEqual([type]);
    }
  });

  it("stays for what has nothing to do with it", () => {
    expect(turler(cevap, olay({ type: "quota_updated" }))).toEqual([
      "assistant_typing",
      "quota_updated",
    ]);
  });
});
