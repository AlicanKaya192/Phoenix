import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { calisanKomutlar, olcumler, yazilanDosyalar } from "./canliDurum";

const kayit = (...govdeler: Record<string, unknown>[]) =>
  govdeler.map((govde, sira) => ({ seq: sira, session_id: "a", at_ms: 0, ...govde }) as Event);
const basladi = (tool_use_id: string, tool: string, input: object) => ({
  type: "tool_started",
  tool_use_id,
  tool,
  input,
});
const bitti = (tool_use_id: string, output = "", is_error = false) => ({
  type: "tool_finished",
  tool_use_id,
  is_error,
  output,
});

describe("what the agent writes", () => {
  it("is the new file, and what goes and comes in one that is changed", () => {
    const olaylar = kayit(
      basladi("1", "Write", { file_path: "C:\\is\\a.py", content: "x = 1\ny = 2\n" }),
      bitti("1"),
      basladi("2", "Edit", { file_path: "C:\\is\\a.py", old_string: "x = 1", new_string: "x = 3" }),
      basladi("3", "Read", { file_path: "C:\\is\\b.py" }),
    );
    expect(yazilanDosyalar(olaylar, "C:\\is")).toEqual([
      {
        kimlik: "1 C:\\is\\a.py",
        dosya: "a.py",
        satirlar: [
          { isaret: "+", metin: "x = 1" },
          { isaret: "+", metin: "y = 2" },
        ],
        biter: true,
        hata: false,
      },
      {
        kimlik: "2 C:\\is\\a.py",
        dosya: "a.py",
        satirlar: [
          { isaret: "-", metin: "x = 1" },
          { isaret: "+", metin: "x = 3" },
        ],
        biter: false,
        hata: false,
      },
    ]);
  });

  it("is the file being written, as far as it is", () => {
    const olaylar = kayit({
      type: "tool_typing",
      tool_use_id: "1",
      tool: "Write",
      input: { file_path: "C:\\is\\a.py", content: "x = 1\ny" },
    });
    expect(yazilanDosyalar(olaylar, "C:\\is")).toEqual([
      expect.objectContaining({
        dosya: "a.py",
        satirlar: [
          { isaret: "+", metin: "x = 1" },
          { isaret: "+", metin: "y" },
        ],
        biter: false,
      }),
    ]);
  });

  it("is each file of a change of Codex's", () => {
    const changes = [
      { path: "yeni.py", kind: { type: "add" }, diff: "a = 1\n" },
      { path: "eski.py", kind: { type: "update" }, diff: "@@ -1 +1 @@\n b\n-c\n+d\n" },
    ];
    const satirlar = yazilanDosyalar(kayit(basladi("1", "fileChange", { changes })), null).map(
      ({ dosya, satirlar }) => [dosya, satirlar.map(({ isaret, metin }) => isaret + metin)],
    );
    expect(satirlar).toEqual([
      ["yeni.py", ["+a = 1"]],
      ["eski.py", [" b", "-c", "+d"]],
    ]);
  });
});

describe("what comes of the commands", () => {
  it("is what each said, and nothing while it runs", () => {
    const olaylar = kayit(
      basladi("1", "Bash", { command: "py a.py", description: "Çalıştır" }),
      bitti("1", "3\n"),
      basladi("2", "Bash", { command: "py b.py" }),
    );
    expect(calisanKomutlar(olaylar)).toEqual([
      { kimlik: "1", komut: "py a.py", ne: "Çalıştır", cikti: "3\n", hata: false },
      { kimlik: "2", komut: "py b.py", ne: null, cikti: null, hata: false },
    ]);
  });

  it("draws the numbers a training prints again and again, and no others", () => {
    const cikti = [
      "Epoch 1/3 - loss: 0.90 - val_accuracy: 0.50",
      "Epoch 2/3 - loss: 0.50 - val_accuracy: 0.70",
      "Epoch 3/3 - loss=0.25 - val_accuracy=0.80",
      "test loss: 0.30",
    ].join("\n");
    expect(olcumler(cikti)).toEqual([
      { ad: "loss", degerler: [0.9, 0.5, 0.25] },
      { ad: "val_accuracy", degerler: [0.5, 0.7, 0.8] },
    ]);
    expect(olcumler("12 passed in 3.2s")).toEqual([]);
  });
});
