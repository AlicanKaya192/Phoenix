import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { sayilanAdimlar, sonAdimlar, surenAdim } from "./adimlar";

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

  it("counts what is done in another program thing by thing, and not how often it is looked at", () => {
    const bilgisayar = (kimlik: string, action: string, element?: string) =>
      adimi(
        "mcp__phoenix__use_computer",
        { action, app: "Steam", ...(element && { shown: { element } }) },
        kimlik,
      );
    const adimlar = oku(
      bilgisayar("1", "open"),
      bilgisayar("2", "look"),
      bilgisayar("3", "click", "Kütüphane"),
      bilgisayar("4", "look"),
      bilgisayar("5", "click", "Oyna"),
    );
    expect(sayilanAdimlar(adimlar).map(({ kimlik, ne }) => [kimlik, ne])).toEqual([
      ["1", "Steam · Kütüphane"],
      ["5", "Steam · Oyna"],
    ]);
  });
});

describe("what is asked for while the turn before goes on", () => {
  const liste = (...durumlar: ("done" | "running")[]) =>
    ({
      ...SOZ,
      type: "progress_updated",
      steps: durumlar.map((state, sira) => ({ text: `${sira}`, state })),
      done: durumlar.filter((durum) => durum === "done").length,
      total: durumlar.length,
    }) as Event;
  const ilk = adimi("Read", { file_path: "a.md" }, "1");
  const ikinci = adimi("Read", { file_path: "b.md" }, "2");

  it("shows nothing any more of the list that was done", () => {
    const olaylar = [SOZ, liste("running"), ilk, liste("done", "done"), SOZ, ikinci];
    expect(surenAdim(olaylar)).toBeNull();
    expect(sonAdimlar(olaylar, null).map(({ kimlik }) => kimlik)).toEqual(["2"]);
  });

  it("goes on with the list that is not done", () => {
    const olaylar = [SOZ, ilk, liste("done", "running"), SOZ, ikinci];
    expect(surenAdim(olaylar)).toMatchObject({ metin: "1", sira: 2, toplam: 2 });
    expect(sonAdimlar(olaylar, null)).toHaveLength(2);
  });
});
