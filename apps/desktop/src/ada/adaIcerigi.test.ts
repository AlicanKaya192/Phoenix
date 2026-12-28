import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { type AdaAyari, VARSAYILAN_ADA } from "./adaAyari";
import { adaIcerigi } from "./adaIcerigi";

const SIMDI = 1_000_000;

const oturum = (kimlik: string, ek: Partial<SessionSummary> = {}): SessionSummary => ({
  session_id: kimlik,
  title: `iş ${kimlik}`,
  cwd: "C:\\kod\\odyssey",
  agent: "claude",
  started_at_ms: 0,
  last_event_at_ms: 0,
  running: true,
  ...ek,
});

/** One session's events; each a number of milliseconds before now. */
function kayit(kimlik: string, ...olaylar: [once: number, govde: Record<string, unknown>][]) {
  return olaylar.map(
    ([once, govde], sira) =>
      ({ seq: sira + 1, session_id: kimlik, at_ms: SIMDI - once, ...govde }) as Event,
  );
}

const BASLADI = { type: "session_started", agent: "codex", cwd: "C:\\kod\\odyssey", model: null };
const MESAJ = { type: "user_message", text: "Testleri düzelt" };
const arac = (tool_use_id: string, command: string) => ({
  type: "tool_started",
  tool_use_id,
  tool: "Bash",
  input: { command },
});
const aracBitti = (tool_use_id: string) => ({
  type: "tool_finished",
  tool_use_id,
  is_error: false,
  output: "",
});
const izin = (request_id: string, ek: Record<string, unknown> = {}) => ({
  type: "permission_requested",
  request_id,
  fingerprint: `iz-${request_id}`,
  tool_use_id: null,
  tool: "Bash",
  input: { command: "pytest -q" },
  risk: "normal",
  ...ek,
});
const TUR_BITTI = { type: "turn_finished", is_error: false, context: null };

function icerik(kayitlar: Event[][], ayar: Partial<AdaAyari> = {}, oturumlar?: SessionSummary[]) {
  const olaylar = new Map(kayitlar.map((biri) => [biri[0]?.session_id ?? "", biri]));
  return adaIcerigi(
    oturumlar ?? [...olaylar.keys()].map((kimlik) => oturum(kimlik)),
    olaylar,
    SIMDI,
    { ...VARSAYILAN_ADA, ...ayar },
  );
}

describe("what the island shows", () => {
  it("is nothing while no agent works", () => {
    expect(icerik([])).toEqual({ tur: "yok" });
    expect(icerik([kayit("a", [90_000, BASLADI])])).toEqual({ tur: "yok" });
  });

  it("is the command an agent runs", () => {
    const a = kayit("a", [9000, BASLADI], [8000, MESAJ], [5000, arac("t1", "pytest -q")]);

    expect(icerik([a])).toMatchObject({
      tur: "calisiyor",
      oturum: "a",
      kim: { ajan: "codex", ad: null },
      adimlar: [{ tur: "test", ne: null, kod: "pytest -q", biter: false }],
      baslik: "iş a",
      calisan: 1,
    });
  });

  it("is that it thinks while no tool runs, with what it did in this turn", () => {
    const a = kayit(
      "a",
      [99_000, BASLADI],
      [90_000, MESAJ],
      [89_000, arac("eski", "ls")],
      [88_000, aracBitti("eski")],
      [80_000, TUR_BITTI],
      [9000, MESAJ],
      [8000, arac("t1", "ls")],
      [7000, aracBitti("t1")],
      [6000, arac("t2", "ls")],
      [5000, aracBitti("t2")],
    );

    expect(icerik([a])).toMatchObject({
      tur: "dusunuyor",
      adimlar: [
        { kimlik: "t1", biter: true },
        { kimlik: "t2", biter: true },
      ],
      calisan: 1,
    });
  });

  it("is the permission that waits longest, before any work", () => {
    const a = kayit("a", [9000, BASLADI], [8000, MESAJ], [3000, izin("i2")]);
    const b = kayit("b", [9000, BASLADI], [8000, MESAJ], [5000, izin("i1")], [2000, izin("i3")]);
    const c = kayit("c", [9000, BASLADI], [8000, MESAJ], [1000, arac("t1", "ls")]);

    expect(icerik([a, b, c])).toEqual({
      tur: "izin",
      oturum: "b",
      kim: { ajan: "codex", ad: null },
      baslik: "iş b",
      proje: "odyssey",
      anMs: SIMDI - 5000,
      istek: {
        kimlik: "i1",
        parmakIzi: "iz-i1",
        arac: "Bash",
        hedef: "pytest -q",
        adim: null,
        yikici: false,
      },
      baskaBekleyen: 2,
    });
  });

  it("does not ask about what a rule settled or the user answered", () => {
    const a = kayit(
      "a",
      [9000, BASLADI],
      [8000, MESAJ],
      [7000, izin("kural", { fingerprint: "" })],
      [6000, izin("i1")],
      [
        5000,
        { type: "permission_resolved", request_id: "i1", decision: "deny", source: "desktop" },
      ],
    );

    expect(icerik([a])).toMatchObject({ tur: "dusunuyor" });
  });

  it("marks a destructive command", () => {
    const a = kayit(
      "a",
      [9000, BASLADI],
      [8000, MESAJ],
      [3000, izin("i1", { risk: "destructive" })],
    );

    expect(icerik([a])).toMatchObject({ tur: "izin", istek: { yikici: true } });
  });

  it("sends the user to the chat for a question or a secret", () => {
    const soru = { type: "question_asked", request_id: "s", fingerprint: "f", questions: [] };
    const sir = { type: "secret_requested", request_id: "x", fingerprint: "f", command: "c" };
    const a = kayit("a", [9000, BASLADI], [8000, MESAJ], [3000, soru]);
    const b = kayit("b", [9000, BASLADI], [8000, MESAJ], [2000, sir]);

    expect(icerik([a, b])).toMatchObject({ tur: "cevap", oturum: "a", baskaBekleyen: 1 });
    expect(icerik([b])).toMatchObject({ tur: "cevap", oturum: "b", baskaBekleyen: 0 });
  });

  it("says for a few seconds that a turn ended, also while others work", () => {
    const biten = (once: number, is_error = false) =>
      kayit("a", [9000, BASLADI], [8500, MESAJ], [once, { ...TUR_BITTI, is_error }]);
    const calisan = kayit("b", [9000, BASLADI], [8000, MESAJ]);

    expect(icerik([biten(5900), calisan])).toMatchObject({ tur: "bitti", oturum: "a" });
    expect(icerik([biten(6100), calisan])).toMatchObject({ tur: "dusunuyor", oturum: "b" });
    expect(icerik([biten(8000, true)])).toMatchObject({ tur: "hata", neden: "tur", oturum: "a" });
  });

  it("still says so when the turn's cost is counted after its end", () => {
    const a = kayit(
      "a",
      [9000, BASLADI],
      [8000, MESAJ],
      [3000, TUR_BITTI],
      [2900, { type: "tokens_spent", models: [] }],
    );

    expect(icerik([a])).toMatchObject({ tur: "bitti", baslik: "iş a" });
  });

  it("says that an agent went away, but not that the user stopped it", () => {
    const giden = (reason: string) =>
      kayit("a", [9000, BASLADI], [8000, MESAJ], [3000, { type: "session_ended", reason }]);

    expect(icerik([giden("agent_exited")], {}, [oturum("a", { running: false })])).toMatchObject({
      tur: "hata",
      neden: "kapandi",
    });
    expect(icerik([giden("stopped")])).toEqual({ tur: "yok" });
  });

  it("follows the agent whose work began last and counts the others", () => {
    const a = kayit("a", [9000, BASLADI], [8000, MESAJ]);
    const b = kayit("b", [9000, BASLADI], [4000, MESAJ], [3000, arac("t", "ls")]);

    expect(icerik([a, b])).toMatchObject({ tur: "calisiyor", oturum: "b", calisan: 2 });
  });
});

describe("when the island shows it", () => {
  const calisan = kayit("a", [9000, BASLADI], [8000, MESAJ]);
  const bekleyen = kayit("a", [9000, BASLADI], [8000, MESAJ], [3000, izin("i1")]);

  it("can be only for what needs the user or has just happened", () => {
    expect(icerik([calisan], { neZaman: "olay" })).toEqual({ tur: "yok" });
    expect(icerik([bekleyen], { neZaman: "olay" })).toMatchObject({ tur: "izin" });
  });

  it("always tells of an agent that has the user's programs open, before any other", () => {
    const acik = { type: "computer_apps", apps: ["chrome"], stop_key: true };
    const kapali = { ...acik, apps: [] };
    const a = kayit("a", [9000, BASLADI], [8000, MESAJ], [7000, acik]);
    const b = kayit("b", [9000, BASLADI], [4000, MESAJ]);

    expect(icerik([a, b], { neZaman: "olay" })).toMatchObject({
      tur: "dusunuyor",
      oturum: "a",
      programlar: ["chrome"],
      calisan: 2,
    });
    const biten = kayit("a", [9000, BASLADI], [8000, MESAJ], [7000, acik], [6000, kapali]);
    expect(icerik([biten], { neZaman: "olay" })).toEqual({ tur: "yok" });
  });

  it("names the programs of the last wish, not those of the one before", () => {
    const acik = (...apps: string[]) => ({ type: "computer_apps", apps, stop_key: true });
    const adim = (app: string) => ({
      type: "tool_started",
      tool_use_id: app,
      tool: "mcp__phoenix__use_computer",
      input: { action: "look", app },
    });
    const once = [
      [9000, BASLADI],
      [8000, MESAJ],
      [7000, acik("calculatorapp", "mspaint")],
      [6000, { type: "turn_finished", is_error: false }],
      [5000, MESAJ],
    ] as Parameters<typeof kayit>[1][];
    const simdi = (...sonra: typeof once) => icerik([kayit("a", ...once, ...sonra)]);

    expect(simdi()).toMatchObject({ tur: "dusunuyor", programlar: [] });
    expect(simdi([4000, adim("mspaint")])).toMatchObject({ programlar: ["mspaint"] });
    const yeni = acik("calculatorapp", "mspaint", "notepad");
    expect(simdi([4000, yeni])).toMatchObject({ programlar: ["notepad"] });
  });

  it("tells which step of its list the agent is at", () => {
    const liste = {
      type: "progress_updated",
      steps: [
        { text: "Duvarlar", state: "done" },
        { text: "Çatı", state: "running" },
      ],
      done: 1,
      total: 2,
    };
    const suren = [
      [9000, BASLADI],
      [8000, MESAJ],
      [7000, liste],
    ] as Parameters<typeof kayit>[1][];
    expect(icerik([kayit("a", ...suren)])).toMatchObject({
      adim: { metin: "Çatı", sira: 2, toplam: 2 },
    });
    // What the user adds meanwhile begins no other work.
    expect(icerik([kayit("a", ...suren, [5000, MESAJ])])).toMatchObject({
      adim: { metin: "Çatı" },
    });
    // The list of the last wish says nothing of this one.
    const biten = [6000, { type: "turn_finished", is_error: false }] as (typeof suren)[0];
    expect(icerik([kayit("a", ...suren, biten, [5000, MESAJ])])).toMatchObject({ adim: null });
  });

  it("can be always", () => {
    expect(icerik([], { neZaman: "her" })).toEqual({ tur: "bosta" });
  });

  it("never shows the inner name of a tool of Phoenix's own", () => {
    const adim = (tool: string, input: object) => ({
      type: "tool_started",
      tool_use_id: "t",
      tool,
      input,
    });
    const simdi = (...son: Parameters<typeof adim>) =>
      icerik([kayit("a", [9000, BASLADI], [8000, MESAJ], [5000, adim(...son)])]);

    expect(simdi("mcp__phoenix__use_computer", { action: "apps" })).toMatchObject({
      tur: "calisiyor",
      adimlar: [{ tur: "bilgisayar", ne: null }],
    });
    expect(simdi("mcp__phoenix__vault_read", { path: "notlar/a.md" })).toMatchObject({
      adimlar: [{ tur: "oku", ne: "notlar/a.md" }],
    });
  });

  it("names no command when the user does not want it there", () => {
    const araclar = kayit("a", [9000, BASLADI], [8000, MESAJ], [5000, arac("t1", "pytest -q")]);

    expect(icerik([araclar], { komut: false })).toMatchObject({
      tur: "calisiyor",
      adimlar: [{ tur: "test", ne: null, kod: null }],
    });
    expect(icerik([bekleyen], { komut: false })).toMatchObject({ istek: { hedef: null } });
  });
});
