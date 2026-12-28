import { describe, expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { ajanlarArasi, ajanSatirlari, etkinlikler } from "./odaDurumu";

let seq = 0;
function olay(govde: Record<string, unknown>, oturum = "s-1", anMs = 0): Event {
  seq += 1;
  return { seq, session_id: oturum, at_ms: anMs, ...govde } as Event;
}

function oturum(kimlik: string, ek: Partial<SessionSummary> = {}): SessionSummary {
  return {
    session_id: kimlik,
    title: "Geri tuşunu düzelt",
    cwd: "C:/kod/odyssey",
    agent: "claude",
    started_at_ms: 0,
    last_event_at_ms: 0,
    running: true,
    ...ek,
  };
}

const basladi = (ek: Record<string, unknown> = {}) =>
  olay({
    type: "session_started",
    agent: "claude",
    agent_session_id: "a-1",
    model: "claude-opus-5-5",
    cli_version: "2.1.332",
    cwd: "C:/kod/odyssey",
    ...ek,
  });
const mesaj = (text = "başla") => olay({ type: "user_message", text });
const aracBasladi = (kimlik: string, arac: string, input: unknown) =>
  olay({ type: "tool_started", tool_use_id: kimlik, tool: arac, input });
const aracBitti = (kimlik: string, hatali = false) =>
  olay({ type: "tool_finished", tool_use_id: kimlik, is_error: hatali, output: "" });
const izinIstendi = (ek: Record<string, unknown> = {}) =>
  olay({
    type: "permission_requested",
    request_id: "p-1",
    fingerprint: "f",
    tool_use_id: "t-1",
    tool: "Bash",
    input: { command: "pytest -q" },
    risk: "normal",
    ...ek,
  });
const turBitti = (context: unknown = null) =>
  olay({ type: "turn_finished", is_error: false, context });

function satir(olaylar: Event[], ozet = oturum("s-1")) {
  const satirlar = ajanSatirlari([ozet], new Map([["s-1", olaylar]]));
  expect(satirlar).toHaveLength(1);
  return satirlar[0];
}

describe("the control room's agents", () => {
  it("are as far as their own list says, while they work by one", () => {
    const liste = (done: number) =>
      olay({
        type: "progress_updated",
        steps: [{ text: "Çatı", state: "running" }],
        done,
        total: 5,
      });
    const suren = [basladi(), mesaj(), liste(1), liste(2)];
    expect(satir([basladi(), mesaj()])?.oran).toBeNull();
    expect(satir(suren)?.oran).toEqual({ biten: 2, toplam: 5 });
    // What the user adds meanwhile begins no other work.
    expect(satir([...suren, mesaj("bir de")])?.oran).toEqual({ biten: 2, toplam: 5 });
    expect(satir([...suren, turBitti()])?.oran).toBeNull();
    expect(satir([...suren, turBitti(), mesaj("yeni iş")])?.oran).toBeNull();
  });

  it("lists only the sessions that run now", () => {
    const olaylar = new Map([
      ["bitti", [basladi(), olay({ type: "session_ended", reason: "stopped" })]],
      ["surdu", [olay({ type: "session_ended", reason: "stopped" }), basladi()]],
    ]);

    const satirlar = ajanSatirlari(
      [oturum("bitti"), oturum("surdu"), oturum("eski", { running: false }), oturum("yeni")],
      olaylar,
    );

    expect(satirlar.map((aday) => aday.kimlik)).toEqual(["surdu", "yeni"]);
  });

  it("is idle with its session's title until a turn runs", () => {
    expect(satir([basladi()])).toMatchObject({
      durum: "bosta",
      simdi: "Geri tuşunu düzelt",
      model: "claude-opus-5-5",
    });
    expect(satir([basladi(), mesaj(), turBitti()])).toMatchObject({ durum: "bosta" });
  });

  it("shows what it works on: the message, then the running tool", () => {
    const olaylar = [basladi(), mesaj("testleri çalıştır\nve anlat")];
    expect(satir(olaylar)).toMatchObject({ durum: "calisiyor", simdi: "testleri çalıştır" });

    olaylar.push(aracBasladi("t-1", "Edit", { file_path: "app/oynatici.py" }));
    expect(satir(olaylar)).toMatchObject({ durum: "calisiyor", simdi: "app/oynatici.py" });
  });

  it("waits for the user while an approval or a secret is open", () => {
    const izinli = [basladi(), mesaj(), izinIstendi()];
    expect(satir(izinli)).toMatchObject({ durum: "izin", simdi: "pytest -q" });
    izinli.push(
      olay({ type: "permission_resolved", request_id: "p-1", decision: "deny", source: "user" }),
    );
    expect(satir(izinli)).toMatchObject({ durum: "calisiyor" });

    const sirli = [
      basladi(),
      mesaj(),
      olay({
        type: "secret_requested",
        request_id: "g-1",
        fingerprint: "f",
        command: "npm publish",
        names: ["NPM_TOKEN"],
      }),
    ];
    expect(satir(sirli)).toMatchObject({ durum: "izin", simdi: "npm publish" });
    sirli.push(olay({ type: "secret_resolved", request_id: "g-1", given: true, source: "user" }));
    expect(satir(sirli)).toMatchObject({ durum: "calisiyor" });
  });

  it("waits for the user while the agent's question is open", () => {
    const olaylar = [
      basladi(),
      mesaj(),
      olay({
        type: "question_asked",
        request_id: "q-1",
        fingerprint: "f",
        questions: [{ question: "Hangi renk?", header: "", options: [], multi_select: false }],
      }),
    ];
    expect(satir(olaylar)).toMatchObject({ durum: "izin", simdi: "Hangi renk?" });
    olaylar.push(
      olay({ type: "question_answered", request_id: "q-1", answers: null, source: "timeout" }),
    );
    expect(satir(olaylar)).toMatchObject({ durum: "calisiyor" });
  });

  it("does not wait for a request a rule settles", () => {
    expect(satir([basladi(), mesaj(), izinIstendi({ fingerprint: "" })])).toMatchObject({
      durum: "calisiyor",
    });
  });

  it("waits in line, is suspended and goes on", () => {
    const olaylar = [
      basladi(),
      olay({ type: "turn_waiting", text: "sıradaki iş", reason: "capacity" }),
    ];
    expect(satir(olaylar)).toMatchObject({ durum: "sirada", simdi: "sıradaki iş" });

    olaylar.push(mesaj("sıradaki iş"), olay({ type: "agent_suspended" }));
    expect(satir(olaylar)).toMatchObject({ durum: "askida" });

    olaylar.push(olay({ type: "agent_resumed" }));
    expect(satir(olaylar)).toMatchObject({ durum: "calisiyor" });
  });

  it("names handed over work by its note while it waits for a turn slot", () => {
    const olaylar = [
      basladi(),
      olay({
        type: "handoff_received",
        handoff_id: "h-1",
        from_session_id: "s-2",
        from_agent: "codex",
        note: "testleri sen koş",
        shared: null,
      }),
      olay({
        type: "turn_waiting",
        text: "[Phoenix] Your teammate…",
        reason: "capacity",
        handoff_id: "h-1",
      }),
    ];

    expect(satir(olaylar)).toMatchObject({ durum: "sirada", simdi: "testleri sen koş" });
  });

  it("names a chat that was moved to it by what the chat started with", () => {
    const olaylar = [
      olay({
        type: "conversation_received",
        handoff_id: "h-1",
        from_session_id: "s-2",
        from_agent: "codex",
        title: "geri tuşunu düzelt",
        messages: [],
        left_out: 0,
      }),
      basladi(),
      olay({ type: "handoff_delivered", handoff_id: "h-1" }),
    ];

    expect(satir(olaylar)).toMatchObject({ durum: "calisiyor", simdi: "geri tuşunu düzelt" });
  });

  it("works on what another agent handed to it", () => {
    const olaylar = [
      basladi(),
      olay({
        type: "handoff_received",
        handoff_id: "h-1",
        from_session_id: "s-2",
        from_agent: "codex",
        note: "testleri sen koş",
        shared: null,
      }),
    ];
    expect(satir(olaylar)).toMatchObject({ durum: "bosta" });

    olaylar.push(olay({ type: "handoff_delivered", handoff_id: "h-1" }, "s-1", 500));
    expect(satir(olaylar)).toMatchObject({
      durum: "calisiyor",
      simdi: "testleri sen koş",
      turBasladiMs: 500,
    });
    expect(satir([...olaylar, turBitti()])).toMatchObject({ durum: "bosta", turBasladiMs: null });
  });

  it("is quiet until it says something again", () => {
    const olaylar = [
      basladi(),
      mesaj(),
      olay({ type: "agent_quiet", quiet_secs: 320, open_tool: null }),
    ];
    expect(satir(olaylar)).toMatchObject({ durum: "sessiz", sessizDakika: 5 });

    olaylar.push(olay({ type: "assistant_text", text: "sürüyor" }));
    expect(satir(olaylar)).toMatchObject({ durum: "calisiyor", sessizDakika: null });
  });

  it("reports the context share only when the agent did", () => {
    expect(satir([basladi(), mesaj(), turBitti()])).toMatchObject({ baglam: null });

    const olaylar = [
      basladi(),
      mesaj(),
      turBitti({ used_tokens: 82_400, window_tokens: 200_000 }),
      mesaj("devam"),
    ];
    expect(satir(olaylar)).toMatchObject({
      baglam: { yuzde: 41, kullanilan: 82_400, pencere: 200_000 },
    });
  });

  it("carries the chosen agent's name and the model it asked for", () => {
    expect(
      satir([
        olay({ type: "definition_chosen", definition_id: "d-1", name: "Belgeci" }),
        olay({ type: "model_chosen", model: "sonnet" }),
      ]),
    ).toMatchObject({ ad: "Belgeci", ajan: "claude", model: "sonnet" });
    expect(satir([basladi()])).toMatchObject({ ad: null });
  });
});

describe("the messages between agents", () => {
  const devir = (kimlik: string, anMs: number) => [
    olay(
      { type: "handoff_sent", handoff_id: kimlik, to_session_id: "s-2", to_agent: "codex" },
      "s-1",
      anMs,
    ),
    olay(
      {
        type: "handoff_received",
        handoff_id: kimlik,
        from_session_id: "s-1",
        from_agent: "claude",
        note: `iş ${kimlik}`,
        shared: null,
      },
      "s-2",
      anMs,
    ),
  ];

  it("lists each handoff once, oldest first, and keeps the latest", () => {
    const hepsi = [5, 3, 1, 4, 2].flatMap((an) => devir(`h${an}`, an));
    const olaylar = new Map([
      ["s-1", hepsi.filter((aday) => aday.session_id === "s-1")],
      ["s-2", hepsi.filter((aday) => aday.session_id === "s-2")],
    ]);

    const mesajlar = ajanlarArasi([oturum("s-2", { agent: "codex" })], olaylar);

    expect(mesajlar.map((aday) => aday.metin)).toEqual(["iş h2", "iş h3", "iş h4", "iş h5"]);
    expect(mesajlar[0]).toMatchObject({ kimden: "claude", kime: "codex", anMs: 2 });
  });
});

describe("the activity", () => {
  it("tells what was done, newest first, and leaves out what failed or still runs", () => {
    const olaylar = [
      basladi(),
      mesaj(),
      aracBasladi("t-1", "Read", { file_path: "a.py" }),
      aracBitti("t-1"),
      aracBasladi("t-2", "Edit", { file_path: "b.py" }),
      aracBitti("t-2", true),
      aracBasladi("t-3", "Write", { file_path: "c.py" }),
      izinIstendi(),
      olay({
        type: "handoff_sent",
        handoff_id: "h",
        to_session_id: "s-2",
        to_agent: "codex",
      }),
    ];

    const liste = etkinlikler([oturum("s-1")], new Map([["s-1", olaylar]]));

    expect(liste.map(({ eylem, hedef }) => [eylem, hedef])).toEqual([
      ["devretti", "→ Codex"],
      ["izinIstedi", "pytest -q"],
      ["okudu", "a.py"],
    ]);
  });

  it("names a file inside the project without the project's own path", () => {
    const olaylar = [
      olay({ type: "session_started", agent: "claude", cwd: "C:\\kod\\odyssey", model: null }),
      aracBasladi("t-1", "Edit", { file_path: "c:\\kod\\odyssey\\app\\ana.py" }),
      aracBitti("t-1"),
      aracBasladi("t-2", "Read", { file_path: "C:\\baska\\b.py" }),
      aracBitti("t-2"),
    ];

    const hedefler = etkinlikler([], new Map([["s-1", olaylar]])).map(({ hedef }) => hedef);

    expect(hedefler.sort()).toEqual(["C:\\baska\\b.py", "app/ana.py"]);
  });

  it.each([
    ["Bash", { command: "ls" }, "calistirdi"],
    ["commandExecution", { command: "ls" }, "calistirdi"],
    ["Edit", { file_path: "a" }, "duzenledi"],
    ["fileChange", { changes: [{ path: "a" }] }, "duzenledi"],
    ["Write", { file_path: "a" }, "yazdi"],
    ["Grep", { pattern: "a" }, "aradi"],
    ["WebSearch", { query: "a" }, "aradi"],
    ["Task", {}, "kullandi"],
  ])("names what the %s tool did", (arac, girdi, eylem) => {
    const olaylar = [aracBasladi("t", arac, girdi), aracBitti("t")];

    expect(etkinlikler([oturum("s-1")], new Map([["s-1", olaylar]]))[0]?.eylem).toBe(eylem);
  });
});

describe("what the team map reads of an agent", () => {
  it("is the session's folder and the tool it used last", () => {
    expect(satir([basladi()])).toMatchObject({ klasor: "C:/kod/odyssey", arac: null });

    const olaylar = [basladi(), mesaj(), aracBasladi("t-1", "Bash", { command: "pytest" })];
    expect(satir(olaylar)?.arac).toBe("term");

    olaylar.push(izinIstendi());
    expect(satir(olaylar)?.arac).toBe("shield");
  });

  it("is the files its tools named, the latest first and each once", () => {
    const olaylar = [
      basladi(),
      mesaj(),
      olay({ type: "tool_started", tool_use_id: "1", tool: "Read", input: { file_path: "a.py" } }),
      olay({ type: "tool_started", tool_use_id: "2", tool: "Bash", input: { command: "ls b.py" } }),
      olay({ type: "tool_started", tool_use_id: "3", tool: "Grep", input: { path: "src" } }),
      olay({
        type: "tool_started",
        tool_use_id: "4",
        tool: "fileChange",
        input: { changes: [{ path: "c, d.py" }, { path: "e.py" }] },
      }),
      olay(
        { type: "tool_started", tool_use_id: "5", tool: "Edit", input: { file_path: "a.py" } },
        "s-1",
        70,
      ),
    ];

    expect(satir(olaylar)?.dosyalar).toEqual([
      { yol: "a.py", eylem: "duzenledi", anMs: 70 },
      { yol: "e.py", eylem: "duzenledi", anMs: 0 },
      { yol: "c, d.py", eylem: "duzenledi", anMs: 0 },
    ]);
  });

  it("names a file inside the session's folder by its short path", () => {
    const oku = (yol: string) =>
      satir([basladi(), mesaj(), aracBasladi("1", "Read", { file_path: yol })])?.dosyalar[0]?.yol;

    expect(oku("C:\\kod\\odyssey\\app\\ana.py")).toBe("app/ana.py");
    expect(oku("C:/kod/odyssey-web/ana.py")).toBe("C:/kod/odyssey-web/ana.py");
  });

  it("keeps the latest five files", () => {
    const olaylar = [1, 2, 3, 4, 5, 6].map((n) =>
      aracBasladi(`t-${n}`, "Read", { file_path: `${n}.py` }),
    );

    expect(satir([basladi(), ...olaylar])?.dosyalar.map((dosya) => dosya.yol)).toEqual([
      "6.py",
      "5.py",
      "4.py",
      "3.py",
      "2.py",
    ]);
  });
});
