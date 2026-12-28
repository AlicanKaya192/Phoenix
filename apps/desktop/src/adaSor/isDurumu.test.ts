import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { isinDurumu } from "./isDurumu";

const kayit = (...govdeler: Record<string, unknown>[]) =>
  govdeler.map((govde, sira) => ({ seq: sira, session_id: "a", at_ms: 0, ...govde }) as Event);
const arac = (tool_use_id: string, tool: string, input: object) => ({
  type: "tool_started",
  tool_use_id,
  tool,
  input,
});

describe("how the work stands, for whoever is asked about it", () => {
  it("tells since when, the step of its list, the last steps and the last words", () => {
    const olaylar = kayit(
      { type: "user_message", text: "ödevimi yap" },
      { type: "assistant_text", text: "Soruları okuyup cevapları yazıyorum." },
      {
        type: "progress_updated",
        steps: [
          { text: "Oku", state: "done" },
          { text: "Yaz", state: "running" },
        ],
        done: 1,
        total: 2,
      },
      arac("1", "Read", { file_path: "odev.docx" }),
      { type: "tool_finished", tool_use_id: "1", is_error: false, output: "" },
      arac("2", "Write", { file_path: "cevap.md" }),
    );
    expect(isinDurumu(olaylar, 125_000)).toBe(
      "How the other work stands right now: it goes on for 2 min. " +
        'Of its own list it is at 2 of 2: "Yaz". ' +
        'Its last steps, the newest last: reads "odev.docx"; writes "cevap.md" (at it now). ' +
        'It last said: "Soruları okuyup cevapları yazıyorum.".',
    );
  });

  it("tells of a pause between two steps, and nothing where nothing was begun", () => {
    const basladi = kayit({ type: "user_message", text: "yap" }, { type: "turn_waiting" });
    expect(isinDurumu(basladi, 1_000)).toBe(
      "How the other work stands right now: it began less than a minute ago. " +
        "Right now it thinks or writes the next one.",
    );
    expect(isinDurumu(kayit({ type: "user_message", text: "yap" }), 1_000)).toBeNull();
  });
});
