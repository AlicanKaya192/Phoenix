import { describe, expect, it } from "vitest";
// The same cassette is read by the Rust protocol crate's test.
import cassette from "../../../../tests/kasetler/protokol-v1/olaylar.jsonl?raw";
import { readEventLine } from "./olayOku";

const KNOWN_EVENTS_IN_CASSETTE = 10;
const UNKNOWN_EVENT_SEQ = 6;

const lines = cassette.split("\n").filter((line) => line.trim() !== "");

describe("readEventLine", () => {
  it("skips an unknown event type and reads the next event", () => {
    const events = lines.map(readEventLine).filter((event) => event !== null);

    expect(events).toHaveLength(KNOWN_EVENTS_IN_CASSETTE);
    expect(events.map((event) => event.seq)).not.toContain(UNKNOWN_EVENT_SEQ);
    const afterUnknown = events.find((event) => event.seq === UNKNOWN_EVENT_SEQ + 1);
    expect(afterUnknown?.type).toBe("permission_resolved");
  });

  it("throws on a line that is not an event", () => {
    expect(() => readEventLine('{"seq":"one"}')).toThrow(TypeError);
    expect(() => readEventLine("not json")).toThrow(SyntaxError);
  });
});
