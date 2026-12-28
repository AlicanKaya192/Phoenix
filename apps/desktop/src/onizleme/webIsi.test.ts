import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { sonYerelAdres, webAnahtari, webIsi } from "./webIsi";

const kayit = (...govdeler: Record<string, unknown>[]) =>
  govdeler.map((govde, seq) => ({ seq, session_id: "s-1", at_ms: 0, ...govde }) as Event);
const basladi = (tool_use_id: string, tool: string, input: object) => ({
  type: "tool_started",
  tool_use_id,
  tool,
  input,
});
const bitti = (tool_use_id: string, output: string, is_error = false) => ({
  type: "tool_finished",
  tool_use_id,
  output,
  is_error,
});

describe("the page a server names", () => {
  it.each([
    ["  ➜  Local:   http://localhost:5173/\n  ➜  Network: use --host", "http://localhost:5173/"],
    ["\u001b[32mhttp://localhost:\u001b[1m5173\u001b[22m/\u001b[39m", "http://localhost:5173/"],
    ["Serving HTTP on 0.0.0.0 port 8000 (http://0.0.0.0:8000/) ...", "http://localhost:8000/"],
    ["Uvicorn running on http://127.0.0.1:8765 (Press CTRL+C)", "http://127.0.0.1:8765"],
    ["Sayfa **http://localhost:3000/giris**.", "http://localhost:3000/giris"],
    ["önce http://localhost:1, sonra http://localhost:2.", "http://localhost:2"],
  ])("is read out of %j", (metin, adres) => {
    expect(sonYerelAdres(metin)).toBe(adres);
  });

  it.each(["https://ornek.example/", "http://localhost.ornek.example/", "localhost", ""])(
    "is not %j",
    (metin) => expect(sonYerelAdres(metin)).toBeNull(),
  );
});

describe("what there is to look at", () => {
  it("is what a command or the agent says, and no address in a file it reads", () => {
    const okuma = [basladi("1", "Read", { file_path: "a.md" }), bitti("1", "http://localhost:1")];
    expect(webIsi(kayit(...okuma))).toBeNull();
    const sunucu = [
      basladi("2", "Bash", { command: "npm run dev" }),
      bitti("2", "http://localhost:5173/"),
    ];
    const yerel = { tur: "yerel", adres: "http://localhost:5173/" };
    expect(webIsi(kayit(...sunucu, ...okuma))).toEqual(yerel);
    expect(
      webIsi(kayit(basladi("3", "Bash", { command: "x" }), bitti("3", "http://localhost:1", true))),
    ).toBeNull();
    expect(
      webIsi(kayit({ type: "assistant_text", text: "Açtım: http://localhost:5173/" })),
    ).toEqual(yerel);
  });

  it("is the agent's own browser while that is what it uses", () => {
    const adim = (action: string, id = action) =>
      basladi(id, "mcp__phoenix__use_browser", { action, url: "https://ornek.example/" });
    expect(webIsi(kayit(adim("open"), adim("look")))).toEqual({ tur: "tarayici" });
    const sonra = [adim("open"), { type: "assistant_text", text: "http://localhost:9/" }];
    expect(webIsi(kayit(...sonra))).toEqual({ tur: "yerel", adres: "http://localhost:9/" });
  });

  it("is one thing for each server, whatever page of it", () => {
    const anahtar = (adres: string) => webAnahtari("s-1", { tur: "yerel", adres });
    expect(anahtar("http://localhost:5173/a")).toBe(anahtar("http://localhost:5173/b"));
    expect(anahtar("http://localhost:5173/")).not.toBe(anahtar("http://localhost:3000/"));
  });
});
