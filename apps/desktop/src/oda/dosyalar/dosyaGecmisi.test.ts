import { describe, expect, it } from "vitest";
import type { Event } from "../../protokol/uretilen/Event";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import { degistiren, dosyaIzleri, kokeGore } from "./dosyaGecmisi";

// String.raw keeps Windows paths readable.
const w = String.raw;

describe("a path a tool named, seen from the root of the repository", () => {
  const KOK = w`C:\kod\Odyssey`;

  it.each([
    [w`C:\kod\Odyssey\app\ders\oynatici.py`, KOK],
    [w`c:\KOD\odyssey\app\ders\oynatici.py`, KOK],
    ["C:/kod/Odyssey/app/ders/oynatici.py", KOK],
    [w`\\?\C:\kod\Odyssey\app\ders\oynatici.py`, KOK],
    ["app/ders/oynatici.py", KOK],
    [w`.\app\ders\oynatici.py`, KOK],
    // The session was started in a folder below the root.
    ["ders/oynatici.py", w`C:\kod\Odyssey\app`],
    [w`..\app\ders\oynatici.py`, "C:/kod/Odyssey/tests/"],
  ])("%s from %s is the same file", (yol, cwd) => {
    expect(kokeGore(yol, cwd, KOK)).toBe("app/ders/oynatici.py");
  });

  it.each([
    [w`C:\kod\Odyssey-2\app.py`, KOK],
    [w`C:\kod\baska.py`, KOK],
    [w`..\baska.py`, KOK],
    [w`D:\kod\Odyssey\app.py`, KOK],
  ])("%s is outside", (yol, cwd) => {
    expect(kokeGore(yol, cwd, KOK)).toBeNull();
  });

  it("in a worktree is not the project's own file", () => {
    expect(kokeGore("app.py", w`C:\kod\Odyssey\.wt\a`, KOK)).toBe(".wt/a/app.py");
    expect(kokeGore("app.py", w`C:\kod\Odyssey\.wt\a`, w`C:\kod\Odyssey\.wt\a`)).toBe("app.py");
  });

  it("keeps letter case and backslashes where the system minds them", () => {
    expect(kokeGore("/is/web/App.py", "/is/web", "/is/web")).toBe("App.py");
    expect(kokeGore("/is/Web/app.py", "/is/web", "/is/web")).toBeNull();
    expect(kokeGore(w`a\b.py`, "/is/web", "/is/web")).toBe(w`a\b.py`);
  });

  it("is the same however its accented letters are written", () => {
    const birlesik = "ödev.py".normalize("NFC");
    expect(kokeGore("ödev.py".normalize("NFD"), "/is", "/is")).toBe(birlesik);
  });
});

const KOK = "C:/kod/odyssey";
let seq = 0;
function olay(kimlik: string, anMs: number, govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: kimlik, at_ms: anMs, ...govde } as Event;
}
const basladi = (kimlik: string, agent: string, cwd = KOK) =>
  olay(kimlik, 0, { type: "session_started", agent, model: null, cwd });
let kullanim = 0;
/** A call and its end two milliseconds later. */
function arac(kimlik: string, anMs: number, tool: string, input: unknown, is_error = false) {
  kullanim += 1;
  const tool_use_id = `t-${kullanim}`;
  return [
    olay(kimlik, anMs, { type: "tool_started", tool_use_id, tool, input }),
    olay(kimlik, anMs + 2, { type: "tool_finished", tool_use_id, is_error, output: "" }),
  ];
}
const DOSYA = { path: "app/oynatici.py", old_path: null };
function izler(
  kayitlar: Record<string, Event[]>,
  dosya: { path: string; old_path: string | null } = DOSYA,
  oturumlar: SessionSummary[] = [],
) {
  return dosyaIzleri(oturumlar, new Map(Object.entries(kayitlar)), KOK)(dosya);
}

describe("the history of a file", () => {
  it("says who read and who changed it, the latest first", () => {
    const gecmis = izler({
      "s-1": [
        basladi("s-1", "claude"),
        ...arac("s-1", 10, "Read", { file_path: w`c:\KOD\odyssey\APP\Oynatici.py` }),
      ],
      "s-2": [
        basladi("s-2", "codex"),
        olay("s-2", 1, { type: "definition_chosen", definition_id: "u", name: "Uygulayıcı" }),
        ...arac("s-2", 20, "fileChange", {
          changes: [{ path: "app/oynatici.py", kind: "update" }],
        }),
      ],
    });

    expect(gecmis.map(({ ajan, ad, eylem, anMs }) => [ajan, ad, eylem, anMs])).toEqual([
      ["codex", "Uygulayıcı", "duzenledi", 22],
      ["claude", null, "okudu", 12],
    ]);
    expect(degistiren(gecmis)?.ajan).toBe("codex");
  });

  it("names no changer for a file that was only read", () => {
    const gecmis = izler({
      "s-1": [basladi("s-1", "claude"), ...arac("s-1", 10, "Read", { file_path: DOSYA.path })],
    });
    expect(gecmis).toHaveLength(1);
    expect(degistiren(gecmis)).toBeNull();
  });

  it("leaves out a call that failed or was refused, and one still running", () => {
    const [basladiAma] = arac("s-1", 30, "Write", { file_path: DOSYA.path });
    const gecmis = izler({
      "s-1": [
        basladi("s-1", "claude"),
        ...arac("s-1", 10, "Edit", { file_path: DOSYA.path }, true),
        basladiAma as Event,
      ],
    });
    expect(gecmis).toEqual([]);
  });

  it("keeps the same file of another worktree apart", () => {
    const gecmis = izler({
      "s-1": [
        basladi("s-1", "claude", `${KOK}/.wt/a`),
        ...arac("s-1", 10, "Edit", { file_path: DOSYA.path }),
      ],
    });
    expect(gecmis).toEqual([]);
  });

  it("follows a renamed file back to its old name", () => {
    const gecmis = izler(
      {
        "s-1": [basladi("s-1", "claude"), ...arac("s-1", 10, "Edit", { file_path: "app/eski.py" })],
      },
      { path: "app/yeni.py", old_path: "app/eski.py" },
    );
    expect(gecmis.map(({ eylem }) => eylem)).toEqual(["duzenledi"]);
  });

  it("takes folder and agent from the session list when the record begins later", () => {
    const kayit = arac("s-9", 10, "Write", { file_path: DOSYA.path });
    const gecmis = izler({ "s-9": kayit }, DOSYA, [
      {
        session_id: "s-9",
        title: "",
        cwd: KOK,
        agent: "codex",
        started_at_ms: 0,
        last_event_at_ms: 0,
        running: true,
      },
    ]);
    expect(gecmis.map(({ ajan }) => ajan)).toEqual(["codex"]);
  });
});
