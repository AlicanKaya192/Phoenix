import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdaAyarlari } from "../ada/AdaAyarlari";
import { AdaSaglayici } from "../ada/AdaSaglayici";
import { AdaUygulama } from "../ada/AdaUygulama";
import { type AdaAyari, adayiKaydet, VARSAYILAN_ADA } from "../ada/adaAyari";
import { CevapUygulama } from "../cevap/CevapUygulama";
import { okumaSuresi } from "../cevap/okumaSuresi";
import type { Kisayol } from "../komutlar/tus";
import { IstekHatasi } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { SorTusuBasisi } from "../uygulama/kabuk";
import type { HemenIstek, HemenSonuc } from "./anlikEmir";
import type {
  DikteHaberi,
  EkranCevabi,
  IndirmeSonu,
  KulakDurumu,
  KulakHaberi,
  SesHaberi,
  SesliKabuk,
} from "./kabuk";
import { SesliSaglayici } from "./SesliSaglayici";
import { kayitliSesli, type SesliAyari, sesliyiKaydet } from "./sesliAyari";

const SIMDI = 1_700_000_000_000;
const ACIK: SesliAyari = {
  acik: true,
  dil: "tr",
  cevap: "sesli",
  ses: "F1",
  sormadan: true,
  mikrofonKapali: false,
  mikrofonTusu: null,
};

let duy: (haber: KulakHaberi) => void;
let ses: (haber: SesHaberi) => void;
let goster: (cevap: EkranCevabi) => void;
let dosyaVar: { hearing: boolean; speaking: boolean; on_card?: boolean; chinese?: boolean };
const sesli = {
  kulakAyarla: vi.fn(
    async (dil: string | null): Promise<KulakDurumu> =>
      dil === null ? "off" : dosyaVar.hearing ? "started" : "no_files",
  ),
  kulagiDinle: vi.fn(async (haber: typeof duy) => {
    duy = haber;
  }),
  mikrofonTusu: vi.fn(async (tus: Kisayol | null, _basildi: () => void) =>
    tus ? ("held" as const) : ("off" as const),
  ),
  kulagaSoyle: vi.fn(async () => {}),
  dikteBaslat: vi.fn<SesliKabuk["dikteBaslat"]>(async () => "started"),
  dikteBitir: vi.fn(async () => {}),
  hazirla: vi.fn(async () => true),
  soyle: vi.fn(async (_metin: string, _ses: string, _dil: string) => true),
  sus: vi.fn(async () => {}),
  sozeDevam: vi.fn(async () => {}),
  hemenYap: vi.fn(async (_: HemenIstek): Promise<HemenSonuc> => ({ told: "unknown" })),
  sesiDinle: vi.fn(async (haber: typeof ses) => {
    ses = haber;
  }),
  sesDosyalari: vi.fn(async () => ({
    hearing: { is_there: dosyaVar.hearing, bytes: 600_000_000 },
    speaking: { is_there: dosyaVar.speaking, bytes: 400_000_000 },
    on_card:
      dosyaVar.on_card === undefined ? null : { is_there: dosyaVar.on_card, bytes: 1_900_000_000 },
    chinese: { is_there: dosyaVar.chinese ?? false, bytes: 177_000_000 },
  })),
  sesDosyalariniIndir: vi.fn<SesliKabuk["sesDosyalariniIndir"]>(),
  indirmeyiDurdur: vi.fn(async () => {}),
  cevabiGoster: vi.fn(async () => {}),
  cevabiOrtala: vi.fn(async () => {}),
  cevabiDinle: vi.fn(async (haber: typeof goster) => {
    goster = haber;
  }),
  cevabiYerlestir: vi.fn(async () => {}),
  cevabiTasi: vi.fn(async () => {}),
  cevabiKapat: vi.fn(async () => {}),
} satisfies SesliKabuk;

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem("phoenix.dil", "tr");
  dosyaVar = { hearing: true, speaking: true };
});

describe("the chat the user speaks in", () => {
  const sohbet = (session_id: string, title: string, last_event_at_ms: number, ek = {}) => ({
    session_id,
    title,
    cwd: "C:/kod/odyssey",
    agent: "claude",
    started_at_ms: 1,
    last_event_at_ms,
    running: false,
    ...ek,
  });
  const SOHBETLER = [
    sohbet("s-1", "Testleri düzelt", 1),
    sohbet("s-2", "Kırmızı araba çiz", 2),
    sohbet("s-3", "En kalabalık şehir", 3, { beside_session: "s-2" }),
    sohbet("s-4", "Eski iş", 4, { removed: true }),
    sohbet("yeni", "", 0),
    sohbet("s-5", "Fıkra anlat", 0, { cwd: "C:/gecici/s-5", scratch: true }),
    sohbet("s-6", "Renkleri seç", 0, { agent: "codex" }),
  ];
  const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
  const gidenler = () =>
    istek.mock.calls.flatMap(([biri]) =>
      biri.method === "send_message" || biri.method === "start_scratch_session" ? [biri] : [],
    );
  const de = async (text: string) => {
    act(() => duy({ told: "wants", text }));
    await act(async () => {});
  };

  beforeEach(async () => {
    sesliyiKaydet(ACIK);
    istek
      .mockReset()
      .mockImplementation(async ({ method }) =>
        method === "list_sessions"
          ? ({ type: "sessions", sessions: SOHBETLER } as unknown as ResponseBody)
          : method.startsWith("start_")
            ? ({ type: "session_started", session_id: "yeni" } as ResponseBody)
            : { type: "accepted" },
      );
  });
  const ac = async () => {
    const cekirdek = {
      baslat: async () => {},
      olaylariDinle: () => () => {},
      olaylariTamamla: async () => {},
      istek,
    };
    const kabuk = {
      adaYerlestir: vi.fn(async () => {}),
      adaSorulunca: async () => {},
      anaPencereyiGoster: async () => {},
      sesli,
    };
    render(<AdaUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
    await act(async () => {});
  };

  it("is the one from before Phoenix was closed, as long as it is there", async () => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "s-1", ajan: "claude" }));
    await ac();
    await de("tekrar dene");
    expect(gidenler()).toEqual([
      {
        method: "send_message",
        params: {
          session_id: "s-1",
          text: "tekrar dene",
          delivery: "queue",
          spoken: { goes_ahead: true },
        },
      },
    ]);
  });

  it.each([
    ["taken off the list", { kimlik: "s-4", ajan: "claude" }],
    ["with another agent", { kimlik: "s-6", ajan: "codex" }],
    ["with one that another agent went on with", { kimlik: "s-6", ajan: "claude" }],
    ["broken", "bozuk"],
  ])("is a new one where the last is %s, and is remembered", async (_ad, kayitli) => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify(kayitli));
    await ac();
    await de("tekrar dene");
    expect(gidenler().map(({ method }) => method)).toEqual(["start_scratch_session"]);
    expect(localStorage.getItem("phoenix.sesli.sohbet")).toBe(
      JSON.stringify({ kimlik: "yeni", ajan: "claude" }),
    );
  });

  it.each([
    ["taken off the list", (biri: (typeof SOHBETLER)[number]) => [{ ...biri, removed: true }]],
    ["deleted", () => []],
  ])("is a new one once the last is %s in the main window", async (_ad, kalan) => {
    await ac();
    await de("Testleri düzelt sohbetinden devam et.");
    const once = istek.getMockImplementation() as NonNullable<
      ReturnType<typeof istek.getMockImplementation>
    >;
    istek.mockImplementation(async (gelen) =>
      gelen.method === "list_sessions"
        ? ({
            type: "sessions",
            sessions: SOHBETLER.flatMap((biri) =>
              biri.session_id === "s-1" ? kalan(biri) : [biri],
            ),
          } as unknown as ResponseBody)
        : once(gelen),
    );
    act(() => duy({ told: "wants", text: "tekrar dene" }));
    await de("ve sonucu yaz");
    // The second is not left behind by the look at the list either.
    expect(gidenler().map(({ method }) => method)).toEqual([
      "start_scratch_session",
      "send_message",
    ]);
  });

  it("is the one the user asks for, by its name or because it is open", async () => {
    await ac();
    localStorage.setItem("phoenix.acikSohbet", "s-1");
    await de("Şu sohbetten devam et.");
    expect(sesli.soyle.mock.lastCall?.[0]).toBe(
      "Tamam, “Testleri düzelt” sohbetinden devam ediyoruz.",
    );
    await de("Kırmızı araba sohbetinden devam et, tekerlekleri büyüt.");
    const kimlere = gidenler().map(({ params }) => "session_id" in params && params.session_id);
    expect(kimlere).toEqual(["s-2"]);
    // Nothing was answered in it: it is no chat to go on with.
    await de("Kalabalık şehir sohbetinden devam et.");
    expect(sesli.soyle.mock.lastCall?.[0]).toBe("Öyle bir sohbet bulamadım.");
  });

  it("is another one for a project's work, in the folder of the project that is named", async () => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "s-5", ajan: "claude" }));
    await ac();
    await de("Odyssey projesinde testleri çalıştır.");
    await de("Bir de giriş ekranı ekle.");
    await de("Yılan oyunu yap.");
    const hepsi = istek.mock.calls.flatMap(([biri]) =>
      ["start_session", "start_scratch_session", "send_message"].includes(biri.method)
        ? [biri]
        : [],
    );
    expect(hepsi).toMatchObject([
      {
        method: "start_session",
        params: { cwd: "C:/kod/odyssey", prompt: "Odyssey projesinde testleri çalıştır." },
      },
      { method: "send_message", params: { session_id: "yeni", text: "Bir de giriş ekranı ekle." } },
      { method: "start_scratch_session", params: { prompt: "Yılan oyunu yap." } },
    ]);
  });

  it.each([
    ["it is in the project that is named", "Odyssey projesinde testleri çalıştır."],
    ["there is no such project", "Mars projesinde ne kaldı?"],
  ])("stays the same where %s", async (_ne, soz) => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "s-1", ajan: "claude" }));
    await ac();
    await de(soz);
    expect(gidenler().map(({ method }) => method)).toEqual(["send_message"]);
  });
});

describe("the model the user speaks with", () => {
  const model = (id: string, name: string, efforts = ["low", "medium", "high", "max"]) => ({
    id,
    name,
    description: "",
    is_default: false,
    efforts,
  });
  const GEMINI = model("gemini-3-pro", "Gemini 3 Pro", ["low", "high"]);
  const OPUS = model("opus", "Opus 5.6");
  const SONNET = model("sonnet", "Sonnet 5.6");
  const sohbet = (session_id: string, agent: string, ek = {}) => ({
    session_id,
    title: session_id,
    cwd: "C:/kod/odyssey",
    agent,
    started_at_ms: 1,
    last_event_at_ms: 1,
    running: false,
    ...ek,
  });
  const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
  let olay: (olay: Event) => void;
  let kayit: Record<string, unknown>[];
  let sira: number;
  const gidenler = () =>
    istek.mock.calls.flatMap(([biri]) =>
      ["send_message", "start_session", "start_scratch_session", "change_model"].includes(
        biri.method,
      )
        ? [biri]
        : [],
    );
  const de = async (text: string) => {
    act(() => duy({ told: "wants", text }));
    await act(async () => {});
  };
  const oldu = (session_id: string, ...olanlar: Record<string, unknown>[]) =>
    act(() => {
      for (const biri of olanlar) {
        sira += 1;
        olay({ seq: sira, at_ms: SIMDI, session_id, ...biri } as unknown as Event);
      }
    });
  const secili = (ajan: string, modeller = {}, cabalar = {}) =>
    localStorage.setItem("phoenix.sonSecim", JSON.stringify({ ajan, modeller, cabalar }));
  const sonSoz = () => sesli.soyle.mock.lastCall?.[0];

  beforeEach(() => {
    sesliyiKaydet(ACIK);
    localStorage.setItem(
      "phoenix.modeller.2",
      JSON.stringify({
        claude: { anMs: Date.now(), modeller: [OPUS, SONNET] },
        gemini: { anMs: Date.now(), modeller: [GEMINI] },
      }),
    );
    secili("gemini", { gemini: GEMINI }, { "gemini gemini-3-pro": "low" });
    kayit = [];
    sira = 100;
    let yeniler = 0;
    istek.mockReset().mockImplementation(async ({ method }) => {
      if (method === "list_sessions") {
        const sessions = [
          sohbet("g-1", "gemini"),
          sohbet("c-1", "claude", { cwd: "C:/gecici/c-1", scratch: true }),
          sohbet("yeni-1", "claude"),
          sohbet("yeni-2", "claude"),
        ];
        return { type: "sessions", sessions } as unknown as ResponseBody;
      }
      if (method === "replay_events") {
        return { type: "events", events: kayit } as unknown as ResponseBody;
      }
      if (method.startsWith("start_")) {
        yeniler += 1;
        return { type: "session_started", session_id: `yeni-${yeniler}` } as ResponseBody;
      }
      return { type: "accepted" };
    });
  });
  const ac = async () => {
    const cekirdek = {
      baslat: async () => {},
      olaylariDinle: (dinle: typeof olay) => {
        olay = dinle;
        return () => {};
      },
      olaylariTamamla: async () => {},
      istek,
    };
    const kabuk = {
      adaYerlestir: vi.fn(async () => {}),
      adaSorulunca: async () => {},
      anaPencereyiGoster: async () => {},
      sesli,
    };
    render(<AdaUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
    await act(async () => {});
  };

  it("stands below its call: the one a new chat begins with", async () => {
    await ac();
    act(() => duy({ told: "called" }));
    expect(screen.getByRole("status").textContent).toBe("DinliyorumGemini 3 Pro · Düşük");
  });

  it("is the one that was picked in the main window meanwhile", async () => {
    await ac();
    secili("claude", { claude: OPUS }, { "claude opus": "max" });
    act(() => void window.dispatchEvent(new StorageEvent("storage")));
    act(() => duy({ told: "called" }));
    expect(screen.getByText("Claude · Opus 5.6 · Maksimum")).toBeTruthy();
    await de("naber");
    expect(gidenler()).toMatchObject([{ params: { agent: "claude", model: "opus" } }]);
  });

  it("is the chat's own where one goes on, also from before Phoenix was started", async () => {
    secili("claude", { claude: OPUS });
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "c-1", ajan: "claude" }));
    kayit = [
      { seq: 1, type: "model_chosen", model: "sonnet" },
      { seq: 2, type: "effort_chosen", effort: "low" },
      { seq: 3, type: "session_started", agent: "claude", model: "claude-sonnet-5-6", cwd: "" },
    ];
    await ac();
    act(() => duy({ told: "called" }));
    expect(screen.getByText("Claude · Sonnet 5.6 · Düşük")).toBeTruthy();
  });

  describe("with one of the island's own in the settings", () => {
    const basla = (baslangic: AdaAyari["baslangic"]) =>
      adayiKaydet({ ...VARSAYILAN_ADA, baslangic });
    const OPUSLA = { runs_on: { agent: "claude", model: "opus" }, effort: "low" } as const;

    it("begins with that one, whatever was picked last", async () => {
      secili("gemini", {});
      basla(OPUSLA);
      await ac();
      act(() => duy({ told: "called" }));
      expect(screen.getByText("Claude · Opus 5.6 · Düşük")).toBeTruthy();
      await de("Bir şiir yaz.");
      expect(gidenler()).toMatchObject([
        { params: { agent: "claude", model: "opus", effort: "low" } },
      ]);
    });

    it("goes on in the chat that is there, whoever it is with", async () => {
      basla(OPUSLA);
      localStorage.setItem(
        "phoenix.sesli.sohbet",
        JSON.stringify({ kimlik: "g-1", ajan: "gemini" }),
      );
      await ac();
      await de("Bir şiir yaz.");
      expect(gidenler()).toMatchObject([{ method: "send_message", params: { session_id: "g-1" } }]);
      await de("Yeni sohbet aç ve bir şiir yaz.");
      expect(gidenler().slice(1)).toMatchObject([
        { params: { agent: "claude", model: "opus", effort: "low" } },
      ]);
    });

    it("leaves it for another one said aloud, and the main window's choice alone", async () => {
      secili("claude", { claude: SONNET });
      const onceki = localStorage.getItem("phoenix.sonSecim");
      basla(OPUSLA);
      localStorage.setItem(
        "phoenix.sesli.sohbet",
        JSON.stringify({ kimlik: "c-1", ajan: "claude" }),
      );
      await ac();
      await de("Gemini'ye geç.");
      await de("Bir şiir yaz.");
      expect(gidenler()).toMatchObject([
        { method: "change_model", params: { session_id: "c-1", agent: "gemini" } },
        { method: "send_message", params: { session_id: "c-1", text: "Bir şiir yaz." } },
      ]);
      expect(localStorage.getItem("phoenix.sonSecim")).toBe(onceki);
      await de("Yeni sohbet aç ve bir şiir yaz.");
      expect(gidenler().slice(2)).toMatchObject([{ params: { agent: "claude", model: "opus" } }]);
    });
  });

  it("is told when it is asked for", async () => {
    await ac();
    await de("Hangi modeldesin?");
    expect(screen.getByText("Gemini 3 Pro · Düşük")).toBeTruthy();
    expect(sonSoz()).toBe("Şu an Gemini üç Pro, çaba düşük.");
    expect(gidenler()).toEqual([]);
  });

  it("changes in the same chat, and works hard where no effort is named", async () => {
    secili("claude", { claude: SONNET }, { "claude sonnet": "low" });
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "c-1", ajan: "claude" }));
    await ac();
    await de("Opus'a geç.");
    expect(gidenler()).toEqual([
      { method: "change_model", params: { session_id: "c-1", model: "opus", effort: "high" } },
    ]);
    expect(sonSoz()).toBe("Tamam, artık Opus beş nokta altı, çaba yüksek.");
    expect(screen.getByText("Claude · Opus 5.6 · Yüksek")).toBeTruthy();
    // The next chat begins with it as well.
    expect(JSON.parse(localStorage.getItem("phoenix.sonSecim") ?? "")).toMatchObject({
      ajan: "claude",
      modeller: { claude: { id: "opus" } },
      cabalar: { "claude opus": "high" },
    });
    oldu("c-1", { type: "model_changed", model: "opus", effort: "high" });
    await de("Çabayı düşük yap ve testleri çalıştır.");
    expect(gidenler().slice(1)).toMatchObject([
      { method: "change_model", params: { model: "opus", effort: "low" } },
      { method: "send_message", params: { session_id: "c-1", text: "testleri çalıştır." } },
    ]);
  });

  it("goes on in the same chat where another agent has it", async () => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "g-1", ajan: "gemini" }));
    await ac();
    await de("Opus'a düşük çabayla geç.");
    expect(sonSoz()).toBe("Tamam, artık Opus beş nokta altı, çaba düşük.");
    oldu(
      "g-1",
      { type: "agent_changed", agent: "claude" },
      { type: "model_changed", model: "opus", effort: "low" },
    );
    await act(async () => {});
    expect(screen.getByText("Claude · Opus 5.6 · Düşük")).toBeTruthy();
    await de("Bana bir fıkra anlat.");
    expect(gidenler()).toMatchObject([
      {
        method: "change_model",
        params: { session_id: "g-1", agent: "claude", model: "opus", effort: "low" },
      },
      { method: "send_message", params: { session_id: "g-1", text: "Bana bir fıkra anlat." } },
    ]);
    expect(localStorage.getItem("phoenix.sesli.sohbet")).toBe(
      JSON.stringify({ kimlik: "g-1", ajan: "claude" }),
    );
  });

  it("waits for the agent that is at work, and says so", async () => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "g-1", ajan: "gemini" }));
    await ac();
    const once = istek.getMockImplementation() as NonNullable<
      ReturnType<typeof istek.getMockImplementation>
    >;
    istek.mockImplementation(async (gelen) => {
      if (gelen.method === "change_model") {
        throw new IstekHatasi({ code: "agent_at_work", message: "" } as never);
      }
      return once(gelen);
    });
    await de("Opus'a geç.");
    expect(sonSoz()).toBe("Şu anki iş bitince değiştirebilirim. İstersen önce durdur de.");
    expect(localStorage.getItem("phoenix.sesli.sohbet")).toContain("gemini");
  });

  it.each([
    ["the user named one", "Şunu bir de Opus baksın bakalım.", "[[model]] Opus 5.6 low", true],
    ["nobody named one", "Bu sayfada ne yazıyor?", "[[model]] Opus 5.6 low", false],
  ])(
    "is another one where the agent understood the wish and %s",
    async (_ne, soz, cevap, gecer) => {
      localStorage.setItem(
        "phoenix.sesli.sohbet",
        JSON.stringify({ kimlik: "g-1", ajan: "gemini" }),
      );
      await ac();
      await de(soz);
      oldu(
        "g-1",
        { type: "user_message", text: soz },
        { type: "assistant_text", text: cevap },
        { type: "turn_finished", is_error: false, context: null },
      );
      await act(async () => {});
      const gecis = gidenler().filter(({ method }) => method === "change_model");
      expect(gecis).toEqual(
        gecer
          ? [
              {
                method: "change_model",
                params: { session_id: "g-1", agent: "claude", model: "opus", effort: "low" },
              },
            ]
          : [],
      );
      expect(sesli.soyle.mock.calls.flat().join(" ")).not.toContain("[[model]]");
    },
  );

  it("takes what was said along with the wish for another agent", async () => {
    await ac();
    await de("Sonnet'e geç, bana bir fıkra anlat.");
    expect(gidenler()).toMatchObject([
      { params: { prompt: "bana bir fıkra anlat.", model: "sonnet", effort: "high" } },
    ]);
  });

  it("stays as it is where there is none of that name, or the core refuses", async () => {
    secili("claude", { claude: SONNET });
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "c-1", ajan: "claude" }));
    await ac();
    await de("Opus 4'e geç.");
    expect(sonSoz()).toBe("Öyle bir model bulamadım.");
    expect(gidenler()).toEqual([]);
    const once = istek.getMockImplementation() as NonNullable<
      ReturnType<typeof istek.getMockImplementation>
    >;
    istek.mockImplementation(async (gelen) => {
      if (gelen.method === "change_model") {
        throw new IstekHatasi({ code: "invalid_model", message: "" } as never);
      }
      return once(gelen);
    });
    await de("Opus'a geç.");
    expect(sonSoz()).toBe("Modeli değiştiremedim.");
    expect(JSON.parse(localStorage.getItem("phoenix.sonSecim") ?? "").modeller.claude.id).toBe(
      "sonnet",
    );
  });

  it("does not have to be the one that writes the code", async () => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "g-1", ajan: "gemini" }));
    await ac();
    await de("Bana Cloud ile bir hesap makinesi yaz.");
    expect(sonSoz()).toBe("Tamam, bunu Claude yapacak.");
    expect(gidenler()).toMatchObject([
      {
        method: "start_session",
        // Where the talk is about a project, the work is done there.
        params: {
          cwd: "C:/kod/odyssey",
          agent: "claude",
          prompt: "Bana Claude ile bir hesap makinesi yaz.",
          choices: { spoken: { aside: expect.stringContaining("named you") } },
        },
      },
    ]);
    // What is picked for the next chat, and the chat the user speaks in, are the same as before.
    expect(JSON.parse(localStorage.getItem("phoenix.sonSecim") ?? "").ajan).toBe("gemini");
    expect(localStorage.getItem("phoenix.sesli.sohbet")).toContain("g-1");
    oldu(
      "yeni-1",
      { type: "user_message", text: "Bana Claude ile bir hesap makinesi yaz." },
      { type: "assistant_text", text: "Yazdım." },
      { type: "turn_finished", is_error: false, context: null },
    );
    await act(async () => {});
    expect(sonSoz()).toBe("Yazdım.");
    await de("Bir de karekök ekle.");
    await de("Canım sıkıldı, ne önerirsin?");
    expect(gidenler().slice(1)).toMatchObject([
      { method: "send_message", params: { session_id: "yeni-1", text: "Bir de karekök ekle." } },
      // While Claude works on, the talk itself is still Gemini's.
      { method: "start_scratch_session", params: { agent: "gemini" } },
    ]);
  });

  it("goes on in the chat from before once that work is done", async () => {
    localStorage.setItem("phoenix.sesli.sohbet", JSON.stringify({ kimlik: "g-1", ajan: "gemini" }));
    await ac();
    await de("Bu kodu Opus yazsın.");
    expect(sonSoz()).toBe("Tamam, bunu Opus beş nokta altı yapacak.");
    expect(gidenler()).toMatchObject([
      { params: { agent: "claude", model: "opus", effort: "high" } },
    ]);
    oldu(
      "yeni-1",
      { type: "user_message", text: "Bu kodu Opus yazsın." },
      { type: "assistant_text", text: "Yazdım." },
      { type: "turn_finished", is_error: false, context: null },
    );
    await act(async () => {});
    await de("Canım sıkıldı, ne önerirsin?");
    expect(gidenler().slice(1)).toMatchObject([
      { method: "send_message", params: { session_id: "g-1" } },
    ]);
  });
});

describe("the island when the user speaks to it", () => {
  let dinleyici: (olay: Event) => void;
  let tusla: (basis: SorTusuBasisi) => void;
  const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
  const kabuk = {
    adaYerlestir: vi.fn(async () => {}),
    adaSorulunca: async (haber: typeof tusla) => {
      tusla = haber;
    },
    anaPencereyiGoster: async () => {},
    sesli,
  };
  let seq = 0;
  const olay = (govde: Record<string, unknown>) => {
    seq += 1;
    act(() => dinleyici({ seq, session_id: "yeni", at_ms: SIMDI, ...govde } as Event));
  };
  const bekle = () => act(() => vi.advanceTimersByTimeAsync(0));
  const dikkat = () => (kabuk.adaYerlestir.mock.lastCall as unknown as [unknown, string])[1];

  beforeEach(async () => {
    vi.useFakeTimers({ now: SIMDI });
    sesliyiKaydet(ACIK);
    istek.mockReset().mockImplementation(async ({ method }) =>
      method === "list_sessions"
        ? ({
            type: "sessions",
            sessions: [
              ...["yeni", "yan", "baska"].map((session_id) => ({ session_id, title: "", cwd: "" })),
              { session_id: "sesle", title: "Yılan oyunu yap.", cwd: "", spoken: true },
            ],
          } as unknown as ResponseBody)
        : method === "start_scratch_session"
          ? ({ type: "session_started", session_id: "yeni" } as ResponseBody)
          : { type: "accepted" },
    );
    const cekirdek = {
      baslat: async () => {},
      olaylariDinle: (yeni: (olay: Event) => void) => {
        dinleyici = yeni;
        return () => {};
      },
      olaylariTamamla: async () => {},
      istek,
    };
    render(<AdaUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
    await bekle();
  });
  afterEach(() => vi.useRealTimers());

  it("has a button in its corner that takes the microphone away and gives it back", () => {
    act(() => duy({ told: "called" }));
    fireEvent.click(screen.getByRole("button", { name: "Mikrofonu kapat" }));
    expect(kayitliSesli("tr").mikrofonKapali).toBe(true);
    expect(screen.getByText("Mikrofon kapalı")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mikrofonu aç" }));
    expect(kayitliSesli("tr").mikrofonKapali).toBe(false);
    expect(screen.getByText("Mikrofon açık")).toBeTruthy();
  });

  it.each([
    ["any chat", "baska"],
    ["one that was begun by voice", "sesle"],
  ])("says nothing of what was only written in %s", (_hangi, session_id) => {
    olay({ type: "user_message", session_id, text: "yap" });
    olay({ type: "turn_finished", session_id, is_error: false, context: null });
    olay({ type: "user_message", session_id, text: "sil" });
    olay({
      type: "permission_requested",
      session_id,
      request_id: "i-1",
      fingerprint: "iz",
      tool_use_id: null,
      tool: "Bash",
      input: { command: "rm x" },
      risk: "normal",
    });
    expect(sesli.soyle).not.toHaveBeenCalled();
  });

  it("is quiet again where the user writes on in the chat they spoke in", async () => {
    act(() => duy({ told: "wants", text: "Bir fikir ver." }));
    await bekle();
    olay({ type: "user_message", text: "Bir fikir ver." });
    olay({ type: "assistant_text", text: "Bir saat yap." });
    olay({ type: "turn_finished", is_error: false, context: null });
    expect(sesli.soyle.mock.lastCall?.[0]).toBe("Bir saat yap.");
    sesli.soyle.mockClear();
    sesli.kulagaSoyle.mockClear();

    olay({ type: "user_message", text: "Yazdığım mesaj." });
    olay({ type: "assistant_text", text: "Yazılı cevap." });
    olay({
      type: "question_asked",
      request_id: "s-1",
      fingerprint: "iz",
      questions: [{ question: "Hangisi?", header: "", options: [], multi_select: false }],
    });
    olay({ type: "question_answered", request_id: "s-1", answers: {} });
    olay({
      type: "permission_requested",
      request_id: "i-1",
      fingerprint: "iz",
      tool_use_id: null,
      tool: "Bash",
      input: { command: "npm test" },
      risk: "normal",
    });
    olay({ type: "permission_resolved", request_id: "i-1", decision: "allow_once" });
    olay({ type: "assistant_text", text: "Bitti." });
    olay({ type: "turn_finished", is_error: false, context: null });
    await bekle();
    expect(sesli.soyle).not.toHaveBeenCalled();
    // Nor does it listen without its name.
    expect(sesli.kulagaSoyle).not.toHaveBeenCalledWith("ask");
    expect(sesli.kulagaSoyle).not.toHaveBeenCalledWith("open");
  });

  it("hears the user while its keys are held, and lets them write where it cannot", async () => {
    const yaziyor = () => screen.queryByRole("textbox") !== null;
    act(() => tusla("short"));
    expect(yaziyor()).toBe(true);
    let yaz: (haber: DikteHaberi) => void = () => {};
    sesli.dikteBaslat.mockImplementationOnce(async (_dil, haber) => {
      yaz = haber;
      return "started";
    });
    act(() => tusla("held"));
    await bekle();
    act(() => yaz({ told: "writes" }));
    expect(yaziyor()).toBe(false);
    expect(screen.getByText("Dinliyorum")).toBeTruthy();
    act(() => tusla("let_go"));
    await bekle();
    act(() => yaz({ told: "written", text: "Bir fikir ver." }));
    act(() => yaz({ told: "wrote" }));
    await bekle();
    expect(istek.mock.calls.map(([{ method }]) => method)).toContain("start_scratch_session");
    expect(yaziyor()).toBe(false);

    sesli.dikteBaslat.mockResolvedValueOnce("no_files");
    act(() => tusla("held"));
    await bekle();
    expect(yaziyor()).toBe(true);
    // Letting them go closes nothing they are to write in.
    act(() => tusla("let_go"));
    await bekle();
    expect(yaziyor()).toBe(true);
  });

  it("takes no answer to its question for a new project", async () => {
    act(() => duy({ told: "wants", text: "Bir fikir ver." }));
    await bekle();
    olay({ type: "user_message", text: "Bir fikir ver." });
    olay({ type: "assistant_text", text: "Ne yapayım istersin?" });
    olay({ type: "turn_finished", is_error: false, context: null });
    act(() => duy({ told: "wants", text: "Yılan oyunu yap." }));
    await bekle();
    expect(istek.mock.lastCall?.[0]).toMatchObject({
      method: "send_message",
      params: { session_id: "yeni", text: "Yılan oyunu yap." },
    });
  });

  it("shows what it did itself for a moment", async () => {
    sesli.hemenYap.mockResolvedValueOnce({ told: "opened", name: "Hesap Makinesi" });
    act(() => duy({ told: "wants", text: "Hesap makinesini aç" }));
    await bekle();
    expect(screen.getByRole("status").textContent).toBe("Hesap Makinesi açılıyor");
    expect(istek.mock.calls.some(([{ method }]) => method === "start_scratch_session")).toBe(false);
  });

  it.each<[string, HemenSonuc, string, string | null]>([
    [
      "Parlaklığı 40 yap",
      { told: "brightness", percent: 40 },
      "Parlaklık %40",
      "Parlaklık yüzde kırk.",
    ],
    [
      "Pil kaç?",
      { told: "battery", percent: 80, is_charging: true },
      "Pil %80, fişe takılı",
      "Pil yüzde seksen, fişe takılı.",
    ],
    ["YouTube'u aç", { told: "done" }, "youtube.com açılıyor", "Açıyorum."],
    ["Aşağı kaydır", { told: "done" }, "Tamam", null],
    ["Müziği durdur", { told: "done" }, "Müzik durdu", null],
    ["Ekran görüntüsü al", { told: "done" }, "Ekran görüntüsü Resimler klasöründe", null],
  ])("tells what came of %j", async (soz, sonuc, gorunen, soylenen) => {
    sesli.hemenYap.mockResolvedValueOnce(sonuc);
    act(() => duy({ told: "wants", text: soz }));
    await bekle();
    expect(screen.getByRole("status").textContent).toBe(gorunen);
    expect(sesli.soyle.mock.calls.map(([metin]) => metin)).toEqual(soylenen ? [soylenen] : []);
  });

  it("listens before everything else, asks, and says the answer without the user's keys", async () => {
    act(() => duy({ told: "called" }));
    expect(screen.getByText("Dinliyorum")).toBeTruthy();
    expect(dikkat()).toBe("called");

    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    expect(screen.getByText("Duydum")).toBeTruthy();
    expect(screen.getByText("dolar nasıl")).toBeTruthy();
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    // Nobody has a switch to press while speaking: the chat is recorded without a question.
    expect(baslat).toMatchObject({
      params: {
        prompt: "dolar nasıl",
        choices: { note: { answer: "yes" }, spoken: { goes_ahead: true } },
      },
    });

    olay({ type: "user_message", text: "dolar nasıl" });
    olay({ type: "assistant_typing", text: "Saat" });
    olay({ type: "assistant_text", text: "Saate bakıyorum." });
    olay({ type: "tool_started", tool_use_id: "a", tool: "Bash", input: { command: "date" } });
    olay({ type: "tool_finished", tool_use_id: "a", is_error: false, output: "17:00" });
    olay({ type: "assistant_text", text: "Saat beş." });
    olay({ type: "turn_finished", is_error: false, context: null });
    expect(sesli.soyle.mock.calls).toEqual([
      ["Saate bakıyorum.", "F1", "tr"],
      ["Saat beş.", "F1", "tr"],
    ]);
    act(() => ses({ told: "speaking" }));

    expect(screen.getByText("Cevabı söylüyorum")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sustur" }));
    expect(sesli.sus).toHaveBeenCalledOnce();
    act(() => ses({ told: "quiet" }));
    expect(screen.queryByText("Cevabı söylüyorum")).toBeNull();
    expect(dikkat()).toBe("none");
  });

  it("stays one and the same box from the name to the end of the work", async () => {
    const ada = () => document.querySelector(".ada");
    const once = istek.getMockImplementation() as (gelen: Request) => Promise<ResponseBody>;
    const yeni = { session_id: "yeni", title: "ev çiz", cwd: "C:/x", agent: "claude" };
    istek.mockImplementation(async (gelen) =>
      gelen.method === "list_sessions"
        ? ({ type: "sessions", sessions: [{ ...yeni, running: true }] } as unknown as ResponseBody)
        : once(gelen),
    );
    act(() => duy({ told: "called" }));
    const kutu = ada();
    expect(kutu).not.toBeNull();
    const gorunur: boolean[] = [];
    const bak = () => gorunur.push(ada() === kutu);
    act(() => duy({ told: "wants", text: "ev çiz" }));
    bak();
    await bekle();
    bak();
    olay({ type: "user_message", text: "ev çiz" });
    bak();
    await bekle();
    bak();
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    bak();
    expect(ada()?.getAttribute("data-tur")).toBe("dusunuyor");
    olay({ type: "tool_started", tool_use_id: "a", tool: "Bash", input: { command: "x" } });
    bak();
    act(() => duy({ told: "called" }));
    bak();
    act(() => duy({ told: "idle" }));
    bak();
    olay({ type: "tool_finished", tool_use_id: "a", is_error: false, output: "" });
    olay({ type: "assistant_text", text: "İsteğiniz yapıldı." });
    act(() => ses({ told: "speaking" }));
    bak();
    act(() => ses({ told: "quiet" }));
    bak();
    olay({ type: "turn_finished", is_error: false, context: null });
    bak();
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    bak();
    expect(gorunur).toEqual(gorunur.map(() => true));
  });

  it("goes on showing the work when the microphone is taken away, and says that it is", async () => {
    const once = istek.getMockImplementation() as (gelen: Request) => Promise<ResponseBody>;
    const yeni = { session_id: "yeni", title: "ev çiz", cwd: "C:/x", agent: "claude" };
    istek.mockImplementation(async (gelen) =>
      gelen.method === "list_sessions"
        ? ({ type: "sessions", sessions: [{ ...yeni, running: true }] } as unknown as ResponseBody)
        : once(gelen),
    );
    act(() => duy({ told: "wants", text: "ev çiz" }));
    await bekle();
    olay({ type: "user_message", text: "ev çiz" });
    olay({ type: "tool_started", tool_use_id: "a", tool: "Read", input: { file_path: "ev.txt" } });
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByText("Okuma: ev.txt")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Mikrofonu kapat" }));
    expect(screen.getByText("Okuma: ev.txt")).toBeTruthy();
    expect(screen.getByText("Mikrofon kapalı")).toBeTruthy();
    // It stands there for as long as it is so.
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(screen.getByText("Okuma: ev.txt")).toBeTruthy();
    expect(screen.getByText("Mikrofon kapalı")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mikrofonu aç" }));
    expect(screen.queryByText("Mikrofon kapalı")).toBeNull();
  });

  it("shows the work of a chat that did not run as the island came up", async () => {
    const durur = { session_id: "yeni", title: "Eski", cwd: "C:/x", agent: "claude" };
    let running = false;
    const once = istek.getMockImplementation() as (gelen: Request) => Promise<ResponseBody>;
    istek.mockImplementation(async (gelen) =>
      gelen.method === "list_sessions"
        ? ({ type: "sessions", sessions: [{ ...durur, running }] } as unknown as ResponseBody)
        : once(gelen),
    );
    // Known since then, and not running.
    olay({ type: "user_message", text: "bir" });
    await bekle();
    olay({ type: "turn_finished", is_error: false, context: null });
    olay({ type: "session_ended", reason: "stopped" });
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(document.querySelector(".ada")).toBeNull();
    running = true;
    olay({ type: "session_started", agent: "claude", cwd: "C:/x" });
    olay({ type: "user_message", text: "iki" });
    await bekle();
    expect(document.querySelector('.ada[data-tur="dusunuyor"]')).not.toBeNull();
  });

  it("asks aloud for the card that is seen, the one that waits longer", async () => {
    act(() => duy({ told: "wants", text: "Market sistemi kodla." }));
    await bekle();
    olay({ type: "user_message", text: "Market sistemi kodla." });
    const kart = (session_id: string, request_id: string, command: string) =>
      olay({
        type: "permission_requested",
        session_id,
        request_id,
        fingerprint: "iz",
        tool_use_id: null,
        tool: "Bash",
        input: { command },
        risk: "normal",
      });
    // A chat nobody speaks in waits already; what is asked aloud is another one.
    kart("baska", "i-0", "git push");
    expect(screen.getByText(/git push/)).toBeTruthy();
    kart("yeni", "i-1", "npm test");
    expect(screen.getByText(/npm test/)).toBeTruthy();
    expect(screen.queryByText(/git push/)).toBeNull();
    act(() => duy({ told: "wants", text: "Evet.", nameless: true }));
    await bekle();
    expect(istek.mock.lastCall?.[0]).toMatchObject({
      method: "answer_permission",
      params: { request_id: "i-1", decision: "allow_once" },
    });
  });

  it("shows what was asked last, not what the chat began with", async () => {
    const [ilk, son] = ["sadece test mesajı", "ev çiz"];
    istek.mockImplementation(async ({ method }) =>
      method === "start_scratch_session"
        ? ({ type: "session_started", session_id: "yeni" } as ResponseBody)
        : method === "list_sessions"
          ? ({
              type: "sessions",
              sessions: [{ session_id: "yeni", title: ilk, cwd: "C:/x", agent: "claude" }],
            } as unknown as ResponseBody)
          : { type: "accepted" },
    );
    act(() => duy({ told: "wants", text: ilk }));
    await bekle();
    olay({ type: "user_message", text: ilk });
    await bekle();
    olay({ type: "turn_finished", is_error: false, context: null });
    act(() => duy({ told: "wants", text: son }));
    await bekle();
    olay({ type: "user_message", text: son });

    expect(screen.getByText(son)).toBeTruthy();
    expect(screen.queryByText(ilk)).toBeNull();
  });

  it("hands on at once what is said while the agent works, and stops it when told", async () => {
    act(() => duy({ told: "wants", text: "ev çiz" }));
    await bekle();
    olay({ type: "user_message", text: "ev çiz" });
    await bekle();
    act(() => duy({ told: "wants", text: "Çatısı kırmızı olsun." }));
    await bekle();
    expect(istek.mock.lastCall?.[0]).toEqual({
      method: "send_message",
      params: { session_id: "yeni", text: "Çatısı kırmızı olsun.", delivery: "interject" },
    });
    olay({ type: "user_message", text: "Çatısı kırmızı olsun." });

    act(() => duy({ told: "wants", text: "Dur!" }));
    await bekle();
    expect(istek.mock.lastCall?.[0]).toEqual({
      method: "stop_session",
      params: { session_id: "yeni" },
    });
    expect(sesli.soyle.mock.lastCall?.[0]).toBe("Durdurdum.");
  });

  describe("when something else is asked while the agent works", () => {
    const HABER = "Son güncel haberler ne?";
    const baslayanlar = () =>
      istek.mock.calls.flatMap(([biri]) =>
        biri.method === "start_scratch_session" ? [biri.params] : [],
      );
    const gidenler = () =>
      istek.mock.calls.flatMap(([biri]) => (biri.method === "send_message" ? [biri.params] : []));

    beforeEach(async () => {
      const once = istek.getMockImplementation() as (gelen: Request) => Promise<ResponseBody>;
      istek.mockImplementation(async (gelen) => {
        const cevap = await once(gelen);
        const kimlik = ["yan", "proje", "site"][baslayanlar().length - 2];
        return cevap.type === "session_started" && kimlik
          ? { ...cevap, session_id: kimlik }
          : cevap;
      });
      act(() => duy({ told: "wants", text: "Market sistemi kodla." }));
      await bekle();
      olay({ type: "user_message", text: "Market sistemi kodla." });
      act(() => duy({ told: "wants", text: HABER }));
      await bekle();
      olay({ type: "user_message", session_id: "yan", text: HABER });
      sesli.soyle.mockClear();
    });

    it("lets the work go on, and gives the answer of another chat", async () => {
      expect(baslayanlar()[1]).toMatchObject({
        prompt: HABER,
        choices: {
          spoken: { goes_ahead: true, beside: "Market sistemi kodla.", beside_session: "yeni" },
        },
      });
      expect(gidenler()).toEqual([]);

      olay({ type: "assistant_text", session_id: "yan", text: "İki haber var." });
      expect(sesli.soyle).not.toHaveBeenCalled();
      olay({ type: "turn_finished", session_id: "yan", is_error: false, context: null });
      expect(sesli.soyle.mock.calls).toEqual([["İki haber var.", "F1", "tr"]]);

      act(() => duy({ told: "wants", text: "Peki yarın dolar nasıl?" }));
      await bekle();
      expect(baslayanlar()).toHaveLength(2);
      expect(gidenler()).toEqual([
        { session_id: "yan", text: "Peki yarın dolar nasıl?", delivery: "queue" },
      ]);

      olay({ type: "assistant_text", text: "Market hazır." });
      olay({ type: "turn_finished", is_error: false, context: null });
      expect(sesli.soyle.mock.lastCall?.[0]).toBe("Market hazır.");
    });

    it("goes on showing the work, and the other chat only where that waits", async () => {
      const once = istek.getMockImplementation() as (gelen: Request) => Promise<ResponseBody>;
      const calisir = (session_id: string) => ({
        session_id,
        title: "İş",
        cwd: "C:/x",
        agent: "claude",
        running: true,
      });
      istek.mockImplementation(async (gelen) =>
        gelen.method === "list_sessions"
          ? ({
              type: "sessions",
              sessions: ["yeni", "yan"].map(calisir),
            } as unknown as ResponseBody)
          : once(gelen),
      );
      olay({ type: "session_started", agent: "claude", cwd: "C:/x" });
      const steps = [{ text: "Sepeti yaz", state: "running" }];
      olay({ type: "progress_updated", steps, done: 0, total: 1 });
      await act(() => vi.advanceTimersByTimeAsync(4_000));
      const ada = () => document.querySelector(".ada")?.textContent;
      expect(ada()).toContain("1/1 Sepeti yaz");
      olay({ type: "assistant_text", session_id: "yan", text: "İki haber var." });
      olay({ type: "turn_finished", session_id: "yan", is_error: false, context: null });
      expect(ada()).toContain("1/1 Sepeti yaz");
      olay({
        type: "question_asked",
        session_id: "yan",
        request_id: "s",
        fingerprint: "f",
        questions: [],
      });
      expect(ada()).toContain("senden cevap bekliyor");
    });

    it("hands over what turns out to be about the work, and keeps no chat of it", async () => {
      olay({ type: "assistant_text", session_id: "yan", text: "[[work]]" });
      olay({ type: "turn_finished", session_id: "yan", is_error: false, context: null });
      await bekle();
      expect(gidenler()).toEqual([{ session_id: "yeni", text: HABER, delivery: "interject" }]);
      expect(istek.mock.calls.map(([biri]) => biri)).toContainEqual({
        method: "remove_session",
        params: { session_id: "yan" },
      });
      expect(localStorage.getItem("phoenix.ada.kaldirilan")).toContain('"yan"');
      expect(sesli.soyle).not.toHaveBeenCalled();
    });

    it("gives a project a chat of its own, whoever knows it for one", async () => {
      olay({ type: "assistant_text", session_id: "yan", text: "[[project]]" });
      olay({ type: "turn_finished", session_id: "yan", is_error: false, context: null });
      await bekle();
      expect(gidenler()).toEqual([]);
      expect(baslayanlar()).toHaveLength(3);
      expect(baslayanlar()[2]).toMatchObject({ prompt: HABER });
      expect(baslayanlar()[2]?.choices?.spoken).toEqual({ goes_ahead: true });

      act(() => duy({ told: "wants", text: "Bana bir web sitesi yap." }));
      await bekle();
      expect(baslayanlar()).toHaveLength(4);
      expect(baslayanlar()[3]?.choices?.spoken).toEqual({ goes_ahead: true });
      expect(sesli.soyle).not.toHaveBeenCalled();
    });

    it("opens the chat the question stands in", () => {
      olay({
        type: "permission_requested",
        session_id: "yan",
        request_id: "i-1",
        fingerprint: "p",
        tool: "WebSearch",
        input: { query: "haberler" },
        risk: "normal",
      });
      act(() => screen.getByRole("button", { name: "Sohbette aç" }).click());
      expect(localStorage.getItem("phoenix.ada.ac")).toContain('"yan"');
    });

    it("says nothing to what was not meant for it", async () => {
      olay({ type: "assistant_text", session_id: "yan", text: "[[nothing]]" });
      olay({ type: "turn_finished", session_id: "yan", is_error: false, context: null });
      await bekle();
      expect(gidenler()).toEqual([]);
      expect(sesli.soyle).not.toHaveBeenCalled();
    });

    it("begins another chat beside other work, and stops both at once", async () => {
      olay({ type: "assistant_text", session_id: "yan", text: "İki haber var." });
      act(() => duy({ told: "wants", text: "Dur." }));
      await bekle();
      const durdurulan = istek.mock.calls.flatMap(([biri]) =>
        biri.method === "stop_session" ? [biri.params.session_id] : [],
      );
      expect(durdurulan).toEqual(["yeni", "yan"]);

      olay({ type: "session_ended", reason: "stopped" });
      olay({ type: "session_ended", session_id: "yan", reason: "stopped" });
      act(() => duy({ told: "wants", text: "Ev çiz." }));
      await bekle();
      olay({ type: "user_message", text: "Ev çiz." });
      act(() => duy({ told: "wants", text: HABER }));
      await bekle();
      expect(baslayanlar()).toHaveLength(3);
      expect(baslayanlar()[2]).toMatchObject({ choices: { spoken: { beside: "Ev çiz." } } });
    });

    it("takes a yes by voice for the chat beside the work too", async () => {
      olay({
        type: "permission_requested",
        session_id: "yan",
        request_id: "i-2",
        fingerprint: "iz",
        tool_use_id: null,
        tool: "Bash",
        input: { command: "npm test" },
        risk: "normal",
      });
      act(() => duy({ told: "wants", text: "Kabul et." }));
      await bekle();
      expect(istek.mock.lastCall?.[0]).toMatchObject({
        method: "answer_permission",
        params: { request_id: "i-2", decision: "allow_once" },
      });
    });
  });

  it("loses nothing of what is said in quick succession, and keeps it in one chat", async () => {
    let basladi = () => {};
    const once = istek.getMockImplementation();
    istek.mockImplementation((gelen) =>
      gelen.method === "start_scratch_session"
        ? new Promise((bitti) => {
            basladi = () => bitti({ type: "session_started", session_id: "yeni" } as ResponseBody);
          })
        : (once as NonNullable<typeof once>)(gelen),
    );
    const gidenler = () =>
      istek.mock.calls.flatMap(([biri]) =>
        biri.method === "send_message" ? [biri.params.text] : [],
      );
    act(() => duy({ told: "wants", text: "Ev çiz." }));
    await bekle();
    act(() => duy({ told: "wants", text: "Çatısı kırmızı olsun." }));
    act(() => duy({ told: "wants", text: "Bir de ağaç ekle." }));
    await bekle();
    expect(gidenler()).toEqual([]);

    await act(async () => basladi());
    await bekle();
    expect(gidenler()).toEqual(["Çatısı kırmızı olsun.", "Bir de ağaç ekle."]);
    expect(
      istek.mock.calls.filter(([{ method }]) => method === "start_scratch_session"),
    ).toHaveLength(1);
  });

  it("records nothing of a chat where the user wants none recorded", async () => {
    localStorage.setItem("phoenix.kayitTercihi", "hic");
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    expect(baslat).toMatchObject({ params: { choices: { note: { answer: "no" } } } });
  });

  it("asks for every permission in a chat where the user wants that", async () => {
    act(() => {
      sesliyiKaydet({ ...ACIK, sormadan: false });
      window.dispatchEvent(new StorageEvent("storage", { key: "phoenix.sesli" }));
    });
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    expect(baslat).toMatchObject({ params: { choices: { spoken: { goes_ahead: false } } } });
  });

  async function izinIste(
    command: string,
    risk: "normal" | "destructive",
    tool = "Bash",
    input: Record<string, unknown> = { command },
  ) {
    act(() => duy({ told: "wants", text: "temizle" }));
    await bekle();
    olay({ type: "user_message", text: "temizle" });
    olay({ type: "assistant_text", text: "Bakıyorum." });
    olay({
      type: "permission_requested",
      request_id: "i-1",
      fingerprint: "iz",
      tool_use_id: null,
      tool,
      input,
      risk,
    });
    act(() => ses({ told: "speaking" }));
    expect(screen.getByText(command)).toBeTruthy();
    act(() => ses({ told: "quiet" }));
    const dinliyor = screen.queryByText("Dinliyorum: “evet” ya da “hayır” de.") !== null;
    expect(dinliyor).toBe(!command.startsWith("rm"));
    act(() => duy({ told: "wants", text: "Kabul et." }));
    await bekle();
    return istek.mock.calls.map(([biri]) => biri);
  }

  it("takes a yes by voice for a risky step in a program, once it has said that it is one", async () => {
    const input = { action: "click", app: "mspaint", shown: { element: "Üçgen" } };
    const gidenler = await izinIste("Üçgen", "destructive", "mcp__phoenix__use_computer", input);
    expect(sesli.soyle.mock.calls.map(([metin]) => metin)).toContain("“Üçgen”, buna basayım mı?");
    expect(gidenler.at(-1)).toMatchObject({
      method: "answer_permission",
      params: { request_id: "i-1", decision: "allow_once" },
    });
  });

  /** The chat the user speaks in, as the core lists it: its work is shown. */
  const listele = () =>
    istek.mockImplementation(async ({ method }) =>
      method === "start_scratch_session"
        ? ({ type: "session_started", session_id: "yeni" } as ResponseBody)
        : method === "list_sessions"
          ? ({
              type: "sessions",
              sessions: [
                {
                  session_id: "yeni",
                  title: "",
                  cwd: "C:/x",
                  agent: "claude",
                  spoken: true,
                  running: true,
                },
              ],
            } as unknown as ResponseBody)
          : { type: "accepted" },
    );

  it("goes when it is sent off at work, and comes back with what is new", async () => {
    listele();
    const boyut = () => (kabuk.adaYerlestir.mock.lastCall as unknown as [unknown])[0];
    const sorar = (request_id: string) =>
      olay({
        type: "permission_requested",
        request_id,
        fingerprint: "iz",
        tool_use_id: null,
        tool: "Bash",
        input: { command: `npm run ${request_id}` },
        risk: "normal",
      });
    act(() => duy({ told: "wants", text: "ev çiz" }));
    await bekle();
    olay({ type: "user_message", text: "ev çiz" });
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(screen.getByText("ev çiz")).toBeTruthy();
    sorar("eski");
    expect(screen.getByText("npm run eski")).toBeTruthy();

    act(() => duy({ told: "wants", text: "Geri çekil." }));
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect([boyut(), dikkat()]).toEqual([null, "none"]);
    expect(istek.mock.calls.map(([{ method }]) => method)).not.toContain("stop_session");

    olay({
      type: "permission_resolved",
      request_id: "eski",
      decision: "allow_once",
      source: "desktop",
    });
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(boyut()).toBeNull();
    sorar("yeni");
    await bekle();
    expect(screen.getByText("npm run yeni")).toBeTruthy();
    expect(boyut()).not.toBeNull();

    olay({
      type: "permission_resolved",
      request_id: "yeni",
      decision: "allow_once",
      source: "desktop",
    });
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(boyut()).toBeNull();
    act(() => duy({ told: "called" }));
    expect(boyut()).not.toBeNull();
  });

  it("names the work by what was asked for, not by what was added to it", async () => {
    listele();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    await bekle();
    olay({ type: "user_message", text: "ev çiz" });
    act(() => duy({ told: "wants", text: "Çatısı kırmızı olsun." }));
    await bekle();
    olay({ type: "user_message", text: "Çatısı kırmızı olsun." });
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(screen.getByText("ev çiz")).toBeTruthy();
    expect(screen.queryByText("Çatısı kırmızı olsun.")).toBeNull();
  });

  it("tells the core once the user wants no question, and begins the next chat so", async () => {
    listele();
    act(() => duy({ told: "wants", text: "Bundan sonra hepsini kabul ediyorum." }));
    await bekle();
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    expect(baslat).toMatchObject({
      params: { choices: { spoken: { goes_ahead: true, asks_nothing: true } } },
    });
    olay({ type: "user_message", text: "dolar nasıl" });
    await bekle();
    const soylenen = () =>
      istek.mock.calls.flatMap(([biri]) => (biri.method === "ask_nothing" ? [biri.params] : []));
    expect(soylenen()).toEqual([{ session_id: "yeni", on: true }]);
    olay({ type: "spoken_to", goes_ahead: true, asks_nothing: true });
    // Taken back in the chat, it can be said again.
    olay({ type: "spoken_to", goes_ahead: true });
    await bekle();
    expect(soylenen().at(-1)).toEqual({ session_id: "yeni", on: false });
    act(() => duy({ told: "wants", text: "Artık bana sorma." }));
    await bekle();
    expect(soylenen().at(-1)).toEqual({ session_id: "yeni", on: true });
    act(() => duy({ told: "wants", text: "Yine bana sor." }));
    await bekle();
    expect(sesli.soyle.mock.lastCall?.[0]).toBe("Tamam, yine soracağım.");
    expect(soylenen().at(-1)).toEqual({ session_id: "yeni", on: false });
  });

  it("gives no permission by voice for what may not be undone", async () => {
    const gidenler = await izinIste("rm -r eski", "destructive");
    expect(gidenler.map(({ method }) => method)).not.toContain("answer_permission");
    expect(sesli.soyle.mock.lastCall?.[0]).toContain("elinle onayla");
  });

  it("gives a permission by voice once it has asked for it, and shows the card meanwhile", async () => {
    const gidenler = await izinIste("npm test", "normal");
    expect(gidenler.at(-1)).toEqual({
      method: "answer_permission",
      params: { request_id: "i-1", fingerprint: "iz", decision: "allow_once" },
    });
    expect(gidenler.map(({ method }) => method)).not.toContain("send_message");
  });
});

describe("the settings of speaking", () => {
  const ayarlar = async (ilk: SesliAyari, ada = VARSAYILAN_ADA) => {
    render(
      <AdaSaglayici
        kabuk={{ adaAyarla: async () => {}, adaSorTusu: async () => "held" }}
        ilkAyar={ada}
        kaydet={() => {}}
      >
        <SesliSaglayici kabuk={sesli} ilkAyar={ilk} kaydet={sesliyiKaydet}>
          <AdaAyarlari />
        </SesliSaglayici>
      </AdaSaglayici>,
    );
    await act(async () => {});
  };
  const dinle = () => screen.getByRole("switch", { name: "“Phoenix” deyince dinle" });

  it("listens to nobody until it is turned on, and says when it listens", async () => {
    await ayarlar(kayitliSesli("tr"));
    expect(sesli.kulakAyarla.mock.calls.every(([dil]) => dil === null)).toBe(true);
    expect(screen.queryByText("Konuştuğun dil")).toBeNull();

    await userEvent.click(dinle());
    expect(sesli.kulakAyarla.mock.lastCall).toEqual(["tr"]);
    expect(kayitliSesli("tr").acik).toBe(true);
    expect(screen.getByText("Hazırlanıyor…")).toBeTruthy();
    act(() => duy({ told: "ready" }));
    expect(screen.getByText(/^Dinliyor\./)).toBeTruthy();
    act(() => duy({ told: "deaf", why: "not_allowed" }));
    expect(screen.getByText(/Windows mikrofona izin vermiyor/)).toBeTruthy();

    await userEvent.click(dinle());
    expect(sesli.kulakAyarla.mock.lastCall).toEqual([null]);
  });

  it("lets go of the microphone and takes it again, by its keys or from the island", async () => {
    await ayarlar(ACIK);
    expect(sesli.mikrofonTusu).toHaveBeenLastCalledWith(null, expect.any(Function));
    await userEvent.click(screen.getByRole("button", { name: /Mikrofon kısayolu/ }));
    const alan = () => screen.getByRole("button", { name: /Yeni tuşlara bas/ });
    // A key that writes, and one that belongs to a command of the window.
    fireEvent.keyDown(alan(), { key: "m", code: "KeyM" });
    expect(screen.getByText(/tek başına bu tuş yazı yazar/)).toBeTruthy();
    fireEvent.keyDown(alan(), { key: "k", code: "KeyK", ctrlKey: true });
    expect(screen.getByText(/komutunda kullanılıyor/)).toBeTruthy();
    expect(sesli.mikrofonTusu).toHaveBeenLastCalledWith(null, expect.any(Function));
    fireEvent.keyDown(alan(), { key: "ş", code: "Semicolon", ctrlKey: true, shiftKey: true });
    const [tus, bas] = sesli.mikrofonTusu.mock.lastCall ?? [];
    expect(tus).toEqual({ ctrl: true, alt: false, shift: true, tus: "ş" });
    expect(kayitliSesli("tr").mikrofonTusu).toEqual(tus);

    act(() => bas?.());
    expect(sesli.kulakAyarla.mock.lastCall).toEqual([null]);
    expect(kayitliSesli("tr")).toMatchObject({ acik: true, mikrofonKapali: true });
    expect(screen.getByText(/Phoenix seni duymuyor/)).toBeTruthy();
    act(() => bas?.());
    expect(sesli.kulakAyarla.mock.lastCall).toEqual(["tr"]);

    sesliyiKaydet({ ...kayitliSesli("tr"), mikrofonKapali: true });
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "phoenix.sesli" })));
    expect(sesli.kulakAyarla.mock.lastCall).toEqual([null]);
    // What the page changes afterwards takes nothing of that back.
    await userEvent.click(screen.getByRole("switch", { name: "Sesle istediğini sormadan yap" }));
    expect(kayitliSesli("tr")).toMatchObject({ mikrofonKapali: true, sormadan: false });
  });

  it("does not listen without the island", async () => {
    await ayarlar(ACIK, { ...VARSAYILAN_ADA, goster: false });
    expect(sesli.kulakAyarla.mock.calls.every(([dil]) => dil === null)).toBe(true);
    expect(screen.getAllByText("Ada penceresi kapalıyken çalışmaz.").length).toBe(2);
  });

  it("fetches the models only when told, shows how far it is, and then listens", async () => {
    dosyaVar = { hearing: false, speaking: true };
    let gelen: (bayt: number) => void = () => {};
    let bitir: (son: IndirmeSonu) => void = () => {};
    sesli.sesDosyalariniIndir.mockImplementation((_, haber) => {
      gelen = haber;
      return new Promise((son) => {
        bitir = son;
      });
    });
    await ayarlar(ACIK);
    expect(screen.getByText(/600 MB, bir kez/)).toBeTruthy();
    expect(sesli.sesDosyalariniIndir).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "İndir" }));
    act(() => gelen(150_000_000));
    expect(screen.getByText("İniyor: %25")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Durdur" }));
    expect(sesli.indirmeyiDurdur).toHaveBeenCalledOnce();

    await act(async () => bitir("wrong"));
    expect(screen.getByText(/beklenen dosya değildi/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "İndir" }));
    dosyaVar.hearing = true;
    sesli.kulakAyarla.mockClear();
    await act(async () => bitir("done"));
    expect(sesli.kulakAyarla.mock.calls).toEqual([["tr"]]);
    expect(screen.queryByRole("button", { name: "İndir" })).toBeNull();
  });

  it("speaks each language of the interface, and fetches a voice of its own only for Chinese", async () => {
    dosyaVar.chinese = false;
    sesli.sesDosyalariniIndir.mockImplementation(async () => {
      dosyaVar.chinese = true;
      return "done";
    });
    await ayarlar(ACIK);
    const sec = async (ad: string) => {
      await userEvent.click(screen.getByRole("button", { name: /^Konuştuğun dil:/ }));
      expect(screen.getAllByRole("option")).toHaveLength(10);
      await userEvent.click(screen.getByRole("option", { name: new RegExp(ad) }));
    };

    await sec("Almanca");
    expect(sesli.kulakAyarla.mock.lastCall).toEqual(["de"]);
    expect(kayitliSesli("tr").dil).toBe("de");
    expect(screen.queryByText("Çince sesi")).toBeNull();

    await sec("Çince");
    expect(screen.getByText("Çince sesi")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "İndir" }));
    expect(sesli.sesDosyalariniIndir.mock.lastCall?.[0]).toBe("chinese");
    expect(screen.queryByRole("button", { name: "İndir" })).toBeNull();
  });

  it("listens at once, and with the graphics card once the user has fetched what that needs", async () => {
    dosyaVar.on_card = false;
    sesli.sesDosyalariniIndir.mockImplementation(async () => {
      dosyaVar.on_card = true;
      return "done";
    });
    await ayarlar(ACIK);
    expect(sesli.kulakAyarla.mock.lastCall).toEqual(["tr"]);
    sesli.kulakAyarla.mockClear();

    await userEvent.click(screen.getByRole("button", { name: "İndir" }));

    expect(sesli.sesDosyalariniIndir.mock.lastCall?.[0]).toBe("on_card");
    // The ear is started anew, and takes the card then.
    expect(sesli.kulakAyarla.mock.calls).toEqual([["tr"]]);
    expect(screen.queryByText("Ekran kartıyla dinle")).toBeNull();
  });

  it("offers the models again when what is there cannot be used", async () => {
    await ayarlar(ACIK);
    expect(screen.queryByRole("button", { name: "İndir" })).toBeNull();

    // The shell throws out what is broken before it tells of it.
    dosyaVar.hearing = false;
    await act(async () => duy({ told: "deaf", why: "no_model" }));

    expect(screen.getByRole("button", { name: "İndir" })).toBeTruthy();
  });

  it("lets the user hear a voice, or put the text back into the middle", async () => {
    await ayarlar(ACIK);
    await userEvent.click(screen.getByText("Erkek"));
    await userEvent.click(screen.getByRole("button", { name: "Dinle" }));
    expect(sesli.soyle.mock.lastCall?.slice(1)).toEqual(["M4", "tr"]);

    await userEvent.click(screen.getByText("Ekranda yazı"));
    expect(kayitliSesli("tr")).toMatchObject({ cevap: "yazi", ses: "M4" });
    await userEvent.click(screen.getByRole("button", { name: "Ortaya al" }));
    expect(sesli.cevabiOrtala).toHaveBeenCalledOnce();
  });
});

describe("the answer's window", () => {
  it("shows the answer, says how large it is, and is moved by its head", async () => {
    render(<CevapUygulama kabuk={sesli} />);
    await act(async () => {});
    act(() =>
      goster({ question: "dolar nasıl", text: "Saat **beş**.", is_whole: false, asks: false }),
    );

    expect(screen.getByText("beş").tagName).toBe("STRONG");
    expect(screen.getByRole("img", { name: "Yazıyor" })).toBeTruthy();
    expect(sesli.cevabiYerlestir).toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText("dolar nasıl"), { button: 0 });
    expect(sesli.cevabiTasi).toHaveBeenCalledOnce();

    const kapat = screen.getByRole("button", { name: "Kapat" });
    fireEvent.pointerDown(kapat, { button: 0 });
    fireEvent.click(kapat);
    expect(sesli.cevabiTasi).toHaveBeenCalledOnce();
    expect(sesli.cevabiKapat).toHaveBeenCalledOnce();

    act(() => goster({ question: "dolar nasıl", text: "Saat beş.", is_whole: true, asks: false }));
    expect(screen.queryByRole("img", { name: "Yazıyor" })).toBeNull();
  });

  it("goes once there was time to read it, but not from under the pointer or with a question", async () => {
    vi.useFakeTimers();
    render(<CevapUygulama kabuk={sesli} />);
    await act(async () => {});
    const gecir = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    const uzun = "Bu cevap okunacak kadar uzun. ".repeat(10);
    act(() => goster({ question: "anlat", text: uzun, is_whole: false, asks: false }));
    gecir(60_000);
    act(() => goster({ question: "anlat", text: uzun, is_whole: true, asks: true }));
    gecir(200_000);
    expect(sesli.cevabiKapat).not.toHaveBeenCalled();

    act(() => goster({ question: "anlat", text: uzun, is_whole: true, asks: false }));
    gecir(20_000);
    fireEvent.pointerEnter(screen.getByRole("region", { name: "Phoenix" }));
    gecir(100_000);
    expect(sesli.cevabiKapat).not.toHaveBeenCalled();
    fireEvent.pointerLeave(screen.getByRole("region", { name: "Phoenix" }));
    gecir(22_000);
    expect(sesli.cevabiKapat).not.toHaveBeenCalled();
    gecir(1_000);
    expect(sesli.cevabiKapat).toHaveBeenCalledOnce();

    expect([okumaSuresi("Beş."), okumaSuresi("a".repeat(9_000))]).toEqual([7_000, 120_000]);
    vi.useRealTimers();
  });
});
