import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { sayilanAdimlar, sonAdimlar } from "./adimlar";

const adimi = (tool: string, input: object, tool_use_id = "a") =>
  ({ seq: 1, session_id: "s", at_ms: 0, type: "tool_started", tool_use_id, tool, input }) as Event;
const SOZ = { seq: 0, session_id: "s", at_ms: 0, type: "user_message", text: "yap" } as Event;
const oku = (...adimlar: Event[]) => sonAdimlar([SOZ, ...adimlar], null);

describe("a step as somebody reads it who knows no code", () => {
  it.each([
    ["pytest -q tests", "test"],
    ["npm install react", "kur"],
    ['git commit -m "x"', "surum"],
    ["cargo build --release", "derle"],
    ["python egit.py", "betik"],
    ["ls -la", "bak"],
    ["taskkill /PID 4", "komut"],
  ])("says what %s is for, and keeps the code apart", (command, tur) => {
    expect(oku(adimi("Bash", { command }))[0]).toMatchObject({ tur, ne: null, kod: command });
  });

  it("says a command in the agent's own words where it has some", () => {
    const [adim] = oku(adimi("Bash", { command: "pytest -q", description: "Testleri çalıştır" }));
    expect(adim).toMatchObject({ tur: "komut", ne: "Testleri çalıştır" });
  });

  it.each([
    ["Grep", { pattern: "foo\\(.*\\)" }, null],
    ["Grep", { pattern: "medeni hukuk" }, "medeni hukuk"],
    ["WebFetch", { url: "https://www.example.com/a?b=1" }, "example.com"],
    ["mcp__baska__do_thing", { id: 3 }, null],
    ["Read", { file_path: "odev.docx" }, "odev.docx"],
  ])("shows of %s only what is no code", (tool, input, ne) => {
    expect(oku(adimi(tool, input))[0]?.ne).toBe(ne);
  });

  it("has the first line of what is written", () => {
    const [adim] = oku(adimi("Write", { file_path: "a.py", content: "\nimport os\nx = 1\n" }));
    expect(adim).toMatchObject({ tur: "yaz", ne: "a.py", kod: "import os" });
  });

  it("counts what is done over and over as one step, and each thing it names as its own", () => {
    const adimlar = oku(
      adimi("Read", { file_path: "a.md" }, "1"),
      adimi("Read", { file_path: "b.md" }, "2"),
      adimi("Bash", { command: "x", description: "Say" }, "3"),
      adimi("Bash", { command: "y", description: "Topla" }, "4"),
    );
    expect(sayilanAdimlar(adimlar).map(({ kimlik, ne }) => [kimlik, ne])).toEqual([
      ["1", "b.md"],
      ["3", "Say"],
      ["4", "Topla"],
    ]);
  });
});
