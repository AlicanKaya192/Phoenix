import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { sessizCalisma } from "./sessizCalisma";

const tur = (...govdeler: Record<string, unknown>[]) =>
  [{ type: "user_message", text: "yaz" }, ...govdeler].map(
    (govde, sira) => ({ seq: sira + 1, session_id: "s", at_ms: 0, ...govde }) as unknown as Event,
  );
const basladi = { type: "tool_started", tool_use_id: "1", tool: "Bash", input: {} };
const bitti = { type: "tool_finished", tool_use_id: "1", is_error: false, output: "" };

describe("what is said of an agent that is silent", () => {
  it("is that it thinks, before its first word and between its steps", () => {
    expect(sessizCalisma(tur())).toBe("dusunuyor");
    expect(sessizCalisma(tur(basladi, bitti))).toBe("dusunuyor");
    const soz = { type: "assistant_text", text: "Bakıyorum." };
    expect(sessizCalisma(tur(soz, basladi, bitti))).toBe("dusunuyor");
  });

  it("is that it works while it writes a file", () => {
    const yaziyor = { type: "tool_typing", tool_use_id: "1", tool: "Write", input: {} };
    expect(sessizCalisma(tur(yaziyor))).toBe("calisiyor");
  });

  it("is nothing while the chat shows it itself, and while the agent is paused", () => {
    expect(sessizCalisma(tur({ type: "assistant_typing", text: "Mer" }))).toBeNull();
    expect(sessizCalisma(tur({ type: "assistant_text", text: "Bitti." }))).toBeNull();
    expect(sessizCalisma(tur(basladi))).toBeNull();
    expect(sessizCalisma(tur({ type: "agent_suspended" }))).toBeNull();
    expect(sessizCalisma(tur({ type: "agent_suspended" }, { type: "agent_resumed" }))).toBe(
      "dusunuyor",
    );
  });
});
