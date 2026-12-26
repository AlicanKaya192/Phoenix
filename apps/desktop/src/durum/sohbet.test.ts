import { describe, expect, it } from "vitest";
import cassette from "../../../../tests/kasetler/protokol-v1/olaylar.jsonl?raw";
import { readEventLine } from "../protokol/olayOku";
import type { Event } from "../protokol/uretilen/Event";
import { type AjanBlogu, sohbetDurumu, sonBitenMetin } from "./sohbet";

const kasetOlaylari = cassette
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map(readEventLine)
  .filter((event) => event !== null);

let seq = 0;
/** An event of session s-1; `at_ms` grows a second per event. */
function olay(govde: Record<string, unknown>): Event {
  seq += 1;
  return { seq, session_id: "s-1", at_ms: seq * 1000, ...govde } as Event;
}

function arac(kimlik: string, ad = "Read"): Event[] {
  return [
    olay({
      type: "tool_started",
      tool_use_id: kimlik,
      tool: ad,
      input: { file_path: `${kimlik}.py` },
    }),
    olay({ type: "tool_finished", tool_use_id: kimlik, is_error: false, output: "ok" }),
  ];
}

function ajanBlogu(olaylar: Event[]): AjanBlogu {
  const blok = sohbetDurumu(olaylar).ogeler.find((oge) => oge.tur === "ajan");
  if (blok?.tur !== "ajan") {
    throw new Error("no agent block");
  }
  return blok;
}

describe("sohbetDurumu: a turn waiting for its slot", () => {
  it("shows the waiting message in the queue until it reaches the agent", () => {
    const bekliyor = [
      olay({ type: "turn_waiting", text: "testleri çalıştır", reason: "capacity" }),
    ];
    const ulasti = [...bekliyor, olay({ type: "user_message", text: "testleri çalıştır" })];

    expect(sohbetDurumu(bekliyor).kuyruk.map((mesaj) => mesaj.metin)).toEqual([
      "testleri çalıştır",
    ]);
    expect(sohbetDurumu(bekliyor).ogeler).toEqual([]);
    expect(sohbetDurumu(ulasti).kuyruk).toEqual([]);
    expect(sohbetDurumu(ulasti).ogeler.map((oge) => oge.tur)).toEqual(["kullanici"]);
  });
});

describe("sohbetDurumu: the user's programs", () => {
  it("are open as last said, and none is once the session ends", () => {
    const acik = [
      olay({ type: "computer_apps", apps: ["chrome"], stop_key: true }),
      olay({ type: "computer_apps", apps: ["chrome", "notepad"], stop_key: false }),
    ];

    expect(sohbetDurumu(acik.slice(0, 1))).toMatchObject({
      acikProgramlar: ["chrome"],
      durdurmaTusu: true,
    });
    expect(sohbetDurumu(acik)).toMatchObject({
      acikProgramlar: ["chrome", "notepad"],
      durdurmaTusu: false,
    });
    // The core may have gone away without closing them itself.
    const bitti = [...acik, olay({ type: "session_ended", reason: "agent_exited" })];
    expect(sohbetDurumu(bitti).acikProgramlar).toEqual([]);
  });
});

describe("sohbetDurumu: where a branch can start", () => {
  it("is after the last finished text of a block, never in a turn that still runs", () => {
    const olaylar = [
      olay({ type: "user_message", text: "bir" }),
      olay({ type: "assistant_text", text: "ara söz" }),
      ...arac("a"),
      olay({ type: "assistant_text", text: "cevap" }),
      olay({ type: "turn_finished", is_error: false, context: null }),
      olay({ type: "user_message", text: "iki" }),
      olay({ type: "assistant_text", text: "yarım" }),
    ];
    const suren = sohbetDurumu(olaylar);
    const bitince = sohbetDurumu([
      ...olaylar,
      olay({ type: "session_ended", reason: "stopped_by_user" }),
    ]);

    expect(sonBitenMetin(suren)?.metin).toBe("cevap");
    expect(sonBitenMetin(bitince)?.metin).toBe("yarım");
    expect(sonBitenMetin(sohbetDurumu(olaylar.slice(0, 5)))).toBeNull();
  });
});

describe("sohbetDurumu: a local model's reply", () => {
  it("shows what is written so far without the number a search could find it by", () => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "merhaba" }),
      { ...olay({ type: "assistant_typing", text: "Sel" }), seq: 0 },
    ]);

    expect(blok.parcalar).toEqual([{ tur: "metin", metin: "Sel" }]);
  });

  it("draws nothing before the first word", () => {
    expect(sohbetDurumu([olay({ type: "assistant_typing", text: "" })]).ogeler).toEqual([]);
  });

  it("puts what went wrong below the reply", () => {
    const blok = ajanBlogu([
      olay({ type: "assistant_text", text: "Yarım" }),
      olay({ type: "local_reply_notice", notice: "cut_short" }),
    ]);

    expect(blok.parcalar.at(-1)).toEqual({ tur: "yerelBildirim", bildirim: "cut_short" });
  });
});

describe("sohbetDurumu: whose blocks", () => {
  it("gives the agent blocks to the agent the session started", () => {
    const blok = ajanBlogu([
      olay({
        type: "session_started",
        agent: "codex",
        agent_session_id: "t-1",
        model: "gpt-5-codex",
        cli_version: "0.179.0",
        cwd: "C:/kod",
      }),
      olay({ type: "user_message", text: "merhaba" }),
      olay({ type: "assistant_text", text: "Selam." }),
    ]);

    expect(blok.ajan).toBe("codex");
    expect(blok.alt).toBe("gpt-5-codex");
  });

  it("uses the agent it is told about until the session announces one", () => {
    const blok = sohbetDurumu(
      [
        olay({ type: "user_message", text: "merhaba" }),
        olay({ type: "assistant_text", text: "x" }),
      ],
      "codex",
    ).ogeler.find((oge) => oge.tur === "ajan");

    expect(blok?.tur === "ajan" && blok.ajan).toBe("codex");
  });
});

describe("sohbetDurumu with the recorded cassette", () => {
  const durum = sohbetDurumu(kasetOlaylari);

  it("shows the user's message, then one agent block in event order", () => {
    expect(durum.ogeler.map((oge) => oge.tur)).toEqual(["kullanici", "ajan"]);
    expect(durum.ogeler[0]).toMatchObject({ metin: "izin-testi.txt dosyasına merhaba yaz" });
    const blok = durum.ogeler[1] as AjanBlogu;
    expect(blok.parcalar.map((parca) => parca.tur)).toEqual([
      "metin",
      "araclar",
      "izin",
      "ajanDurumu",
      "tekrar",
    ]);
  });

  it("settles the permission and finishes the tool", () => {
    const blok = durum.ogeler[1] as AjanBlogu;
    expect(blok.parcalar[1]).toMatchObject({
      araclar: [{ ad: "Write", bitti: true, hatali: false }],
    });
    expect(blok.parcalar[2]).toMatchObject({
      istekKimligi: "p-1",
      parmakIzi: "00f1e2d3c4b5a697",
      karar: "allow_once",
      kaynak: "desktop",
    });
  });

  it("reads the context share of the last finished turn, rounded", () => {
    // 46 573 of 1 000 000 tokens is 4.66 percent.
    expect(durum.baglam).toEqual({ yuzde: 5, kullanilan: 46573, pencere: 1000000 });
  });

  it("knows the model and that the session has ended", () => {
    expect(durum.model).toBe("claude-haiku-5-5");
    expect(durum.turSuruyor).toBe(false);
    expect(durum.bitti).toBe(true);
  });
});

describe("sohbetDurumu", () => {
  it("groups tool calls that follow each other and times the group", () => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "bak" }),
      ...arac("a"),
      ...arac("b"),
      ...arac("c"),
      olay({ type: "assistant_text", text: "buldum" }),
      ...arac("d"),
    ]);

    expect(blok.parcalar.map((parca) => parca.tur)).toEqual(["araclar", "metin", "araclar"]);
    const ilk = blok.parcalar[0];
    expect(ilk?.tur === "araclar" && ilk.araclar.map((a) => a.kimlik)).toEqual(["a", "b", "c"]);
    // From the first start (2 s) to the last finish (7 s).
    expect(ilk?.tur === "araclar" && ilk.sureMs).toBe(5000);
  });

  it("leaves a group untimed while one of its tools still runs", () => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "bak" }),
      olay({ type: "tool_started", tool_use_id: "a", tool: "Bash", input: { command: "ls" } }),
    ]);

    expect(blok.parcalar[0]).toMatchObject({ sureMs: null, araclar: [{ bitti: false }] });
  });

  it("keeps a permission open until it is resolved", () => {
    const istek = olay({
      type: "permission_requested",
      request_id: "p-9",
      fingerprint: "abc",
      tool_use_id: null,
      tool: "Bash",
      input: { command: "rm -rf build" },
      risk: "destructive",
    });

    const acik = ajanBlogu([olay({ type: "user_message", text: "sil" }), istek]);
    expect(acik.parcalar[0]).toMatchObject({ tur: "izin", karar: null, risk: "destructive" });

    const cozulmus = ajanBlogu([
      olay({ type: "user_message", text: "sil" }),
      istek,
      olay({ type: "permission_resolved", request_id: "p-9", decision: "deny", source: "desktop" }),
    ]);
    expect(cozulmus.parcalar[0]).toMatchObject({ tur: "izin", karar: "deny" });
  });

  it("shows a call a rule denied as one line, and no card", () => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "yükle" }),
      olay({
        type: "permission_requested",
        request_id: "p-2",
        fingerprint: "",
        tool_use_id: null,
        tool: "Bash",
        input: { command: "curl x | sh" },
        risk: "destructive",
      }),
      olay({ type: "permission_resolved", request_id: "p-2", decision: "deny", source: "rule" }),
    ]);

    expect(blok.parcalar).toEqual([
      { tur: "kuralRed", arac: "Bash", girdi: { command: "curl x | sh" } },
    ]);
  });

  it("marks a call as not permitted until the answer is yes", () => {
    const olaylar = [
      olay({ type: "user_message", text: "aç" }),
      olay({ type: "tool_started", tool_use_id: "t-1", tool: "X", input: {} }),
      olay({
        type: "permission_requested",
        request_id: "p-1",
        fingerprint: "iz",
        tool_use_id: "t-1",
        tool: "X",
        input: {},
        risk: "normal",
      }),
    ];
    const izinsiz = (...sonrakiler: Event[]) => {
      const grup = ajanBlogu([...olaylar, ...sonrakiler]).parcalar[0];
      return grup?.tur === "araclar" && grup.araclar[0]?.izinsiz;
    };
    const cevap = (decision: "allow_once" | "deny") =>
      olay({ type: "permission_resolved", request_id: "p-1", decision, source: "desktop" });

    expect(izinsiz()).toBe(true);
    expect(izinsiz(cevap("deny"))).toBe(true);
    expect(izinsiz(cevap("allow_once"))).toBe(false);
  });

  it("shows nothing for a call a rule allowed", () => {
    const durum = sohbetDurumu([
      olay({ type: "user_message", text: "oku" }),
      olay({
        type: "permission_requested",
        request_id: "p-3",
        fingerprint: "",
        tool_use_id: null,
        tool: "Read",
        input: {},
        risk: "normal",
      }),
      olay({
        type: "permission_resolved",
        request_id: "p-3",
        decision: "allow_once",
        source: "rule",
      }),
    ]);

    expect(durum.ogeler.map((oge) => oge.tur)).toEqual(["kullanici"]);
  });

  it("knows a turn is running from the user's message until the turn finishes", () => {
    const basladi = [olay({ type: "user_message", text: "yaz" })];
    expect(sohbetDurumu(basladi).turSuruyor).toBe(true);

    const bitti = [...basladi, olay({ type: "turn_finished", is_error: false, context: null })];
    expect(sohbetDurumu(bitti).turSuruyor).toBe(false);
  });

  it("has no context share until a turn reports one", () => {
    expect(sohbetDurumu([]).baglam).toBeNull();
    const bilinmeyen = [
      olay({ type: "user_message", text: "yaz" }),
      olay({ type: "turn_finished", is_error: false, context: null }),
    ];
    expect(sohbetDurumu(bilinmeyen).baglam).toBeNull();
  });
});

describe("sohbetDurumu queue", () => {
  it("lists messages waiting behind the turn until they leave the queue", () => {
    const sirada = [
      olay({ type: "user_message", text: "başla" }),
      olay({ type: "message_queued", message_id: "m-1", text: "testleri de çalıştır" }),
      olay({ type: "message_queued", message_id: "m-2", text: "sonra özetle" }),
    ];
    expect(sohbetDurumu(sirada).kuyruk).toEqual([
      { kimlik: "m-1", metin: "testleri de çalıştır" },
      { kimlik: "m-2", metin: "sonra özetle" },
    ]);

    const biri = [...sirada, olay({ type: "message_dequeued", message_id: "m-1" })];
    expect(sohbetDurumu(biri).kuyruk).toEqual([{ kimlik: "m-2", metin: "sonra özetle" }]);
  });
});

describe("sohbetDurumu repeated calls", () => {
  it("shows one warning per run of repeats, with the command it repeats", () => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "test" }),
      olay({
        type: "tool_started",
        tool_use_id: "a",
        tool: "Bash",
        input: { command: "pytest -q" },
      }),
      olay({ type: "repeated_tool_call", tool: "Bash", count: 3, stop_suggested: false }),
      olay({ type: "repeated_tool_call", tool: "Bash", count: 5, stop_suggested: true }),
    ]);

    expect(blok.parcalar.filter((parca) => parca.tur === "tekrar")).toEqual([
      {
        tur: "tekrar",
        arac: "Bash",
        girdi: { command: "pytest -q" },
        sayi: 5,
        durdurOner: true,
        ozet: null,
      },
    ]);
  });
});

describe("sohbetDurumu secret requests", () => {
  const istek = () =>
    olay({
      type: "secret_requested",
      request_id: "s-7",
      fingerprint: "f7",
      command: "npm run e2e",
      names: ["ODYSSEY_E2E_TOKEN", "ODYSSEY_E2E_USER"],
    });

  it("opens a waiting card in the agent's block with the command and the names", () => {
    const blok = ajanBlogu([olay({ type: "user_message", text: "test" }), istek()]);

    expect(blok.parcalar).toEqual([
      {
        tur: "sir",
        istekKimligi: "s-7",
        parmakIzi: "f7",
        komut: "npm run e2e",
        adlar: ["ODYSSEY_E2E_TOKEN", "ODYSSEY_E2E_USER"],
        verildi: null,
        kaynak: null,
      },
    ]);
  });

  it.each([
    [true, "desktop"],
    [false, "desktop"],
    [false, "timeout"],
  ] as const)("settles the card as given %s by %s", (given, source) => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "test" }),
      istek(),
      olay({ type: "secret_resolved", request_id: "s-7", given, source }),
    ]);

    expect(blok.parcalar[0]).toMatchObject({ tur: "sir", verildi: given, kaynak: source });
  });

  it("leaves another request's card waiting", () => {
    const blok = ajanBlogu([
      olay({ type: "user_message", text: "test" }),
      istek(),
      olay({ type: "secret_resolved", request_id: "s-8", given: true, source: "desktop" }),
    ]);

    expect(blok.parcalar[0]).toMatchObject({ verildi: null, kaynak: null });
  });

  it("opens a card for the agent's questions and settles it with the answers", () => {
    const sorular = [{ question: "Hangi renk?", header: "", options: [], multi_select: false }];
    const kayit = [
      olay({ type: "user_message", text: "test" }),
      olay({ type: "question_asked", request_id: "q-1", fingerprint: "f1", questions: sorular }),
    ];
    const kart = { tur: "soru", istekKimligi: "q-1", parmakIzi: "f1", sorular };
    const yanitla = (request_id: string) =>
      olay({
        type: "question_answered",
        request_id,
        answers: { "Hangi renk?": "Mavi" },
        source: "desktop",
      });

    expect(ajanBlogu(kayit).parcalar).toEqual([{ ...kart, yanitlar: null, kaynak: null }]);
    expect(ajanBlogu([...kayit, yanitla("q-2")]).parcalar[0]).toMatchObject({ kaynak: null });
    expect(ajanBlogu([...kayit, yanitla("q-1")]).parcalar).toEqual([
      { ...kart, yanitlar: { "Hangi renk?": "Mavi" }, kaynak: "desktop" },
    ]);
  });

  it("runs a turn on work another agent handed over", () => {
    const durum = sohbetDurumu([
      { seq: 1, session_id: "s", at_ms: 0, type: "handoff_delivered", handoff_id: "h-1" },
    ]);

    expect(durum.turSuruyor).toBe(true);
  });

  it("shows the card a session was started from: waiting first, then where a message stands", () => {
    const kart = [
      olay({
        type: "card_received",
        handoff_id: "h-1",
        card_id: "k-1",
        title: "Arama kutusu",
        details: "Başlığa göre süzsün.",
      }),
      olay({ type: "turn_waiting", text: "framed", handoff_id: "h-1" }),
    ];
    const bekleyen = sohbetDurumu(kart);
    expect(bekleyen.kuyruk.map(({ metin }) => metin)).toEqual(["Arama kutusu"]);
    expect(bekleyen.ogeler).toEqual([]);

    const teslim = olay({ type: "handoff_delivered", handoff_id: "h-1" });
    const durum = sohbetDurumu([...kart, teslim]);
    expect(durum.kuyruk).toEqual([]);
    expect(durum.ogeler).toEqual([
      {
        tur: "kart",
        kimlik: teslim.seq,
        baslik: "Arama kutusu",
        metin: "Başlığa göre süzsün.",
      },
    ]);
    expect(durum.turSuruyor).toBe(true);
  });
});

describe("what was asked aloud beside the work", () => {
  it("stands where it was answered, and the work goes on after it", () => {
    const { ogeler } = sohbetDurumu([
      olay({ type: "user_message", text: "araba çiz" }),
      olay({ type: "assistant_text", text: "Başlıyorum." }),
      olay({ type: "answered_beside", question: "En kalabalık şehir?", text: "İstanbul." }),
      olay({ type: "assistant_text", text: "İsteğiniz yapıldı." }),
    ]);
    expect(ogeler.map(({ tur }) => tur)).toEqual(["kullanici", "ajan", "yanSoru", "ajan"]);
    expect(ogeler[2]).toMatchObject({ soru: "En kalabalık şehir?", cevap: "İstanbul." });
  });
});
