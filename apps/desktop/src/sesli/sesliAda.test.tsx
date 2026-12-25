import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdaAyarlari } from "../ada/AdaAyarlari";
import { AdaSaglayici } from "../ada/AdaSaglayici";
import { AdaUygulama } from "../ada/AdaUygulama";
import { VARSAYILAN_ADA } from "../ada/adaAyari";
import { CevapUygulama } from "../cevap/CevapUygulama";
import { okumaSuresi } from "../cevap/okumaSuresi";
import type { Event } from "../protokol/uretilen/Event";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { HemenIstek, HemenSonuc } from "./anlikEmir";
import type {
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
};

let duy: (haber: KulakHaberi) => void;
let ses: (haber: SesHaberi) => void;
let goster: (cevap: EkranCevabi) => void;
let dosyaVar: { hearing: boolean; speaking: boolean };
const sesli = {
  kulakAyarla: vi.fn(
    async (dil: string | null): Promise<KulakDurumu> =>
      dil === null ? "off" : dosyaVar.hearing ? "started" : "no_files",
  ),
  kulagiDinle: vi.fn(async (haber: typeof duy) => {
    duy = haber;
  }),
  kulagaSoyle: vi.fn(async () => {}),
  dikteBaslat: vi.fn(async (): Promise<KulakDurumu> => "started"),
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

describe("the island when the user speaks to it", () => {
  let dinleyici: (olay: Event) => void;
  const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
  const kabuk = {
    adaYerlestir: vi.fn(async () => {}),
    adaSorulunca: async () => {},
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
    istek
      .mockReset()
      .mockImplementation(async ({ method }) =>
        method === "list_sessions"
          ? { type: "sessions", sessions: [] }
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

    act(() => duy({ told: "wants", text: "hava nasıl" }));
    expect(screen.getByText("Duydum")).toBeTruthy();
    expect(screen.getByText("hava nasıl")).toBeTruthy();
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    // Nobody has a switch to press while speaking: the chat is recorded without a question.
    expect(baslat).toMatchObject({
      params: {
        prompt: "hava nasıl",
        choices: { note: { answer: "yes" }, spoken: { goes_ahead: true } },
      },
    });

    olay({ type: "user_message", text: "hava nasıl" });
    olay({ type: "assistant_typing", text: "Saat" });
    olay({ type: "assistant_text", text: "Saate bakıyorum." });
    olay({ type: "tool_started", tool_use_id: "a", tool: "Bash", input: { command: "date" } });
    olay({ type: "tool_finished", tool_use_id: "a", is_error: false, output: "17:00" });
    olay({ type: "assistant_text", text: "Saat beş." });
    olay({ type: "turn_finished", is_error: false, context: null });
    expect(sesli.soyle.mock.calls).toEqual([["Saat beş.", "F1", "tr"]]);
    act(() => ses({ told: "speaking" }));

    expect(screen.getByText("Cevabı söylüyorum")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sustur" }));
    expect(sesli.sus).toHaveBeenCalledOnce();
    act(() => ses({ told: "quiet" }));
    expect(screen.queryByText("Cevabı söylüyorum")).toBeNull();
    expect(dikkat()).toBe("none");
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
        return cevap.type === "session_started" && baslayanlar().length > 1
          ? { ...cevap, session_id: "yan" }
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
        choices: { spoken: { goes_ahead: true, beside: "Market sistemi kodla." } },
      });
      expect(gidenler()).toEqual([]);

      olay({ type: "assistant_text", session_id: "yan", text: "İki haber var." });
      expect(sesli.soyle).not.toHaveBeenCalled();
      olay({ type: "turn_finished", session_id: "yan", is_error: false, context: null });
      expect(sesli.soyle.mock.calls).toEqual([["İki haber var.", "F1", "tr"]]);

      act(() => duy({ told: "wants", text: "Peki yarın hava nasıl?" }));
      await bekle();
      expect(baslayanlar()).toHaveLength(2);
      expect(gidenler()).toEqual([
        { session_id: "yan", text: "Peki yarın hava nasıl?", delivery: "queue" },
      ]);

      olay({ type: "assistant_text", text: "Market hazır." });
      olay({ type: "turn_finished", is_error: false, context: null });
      expect(sesli.soyle.mock.lastCall?.[0]).toBe("Market hazır.");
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
    act(() => duy({ told: "wants", text: "hava nasıl" }));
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
    act(() => duy({ told: "wants", text: "hava nasıl" }));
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

  it("lets the user hear a voice, or put the text back into the middle", async () => {
    await ayarlar(ACIK);
    await userEvent.click(screen.getByRole("button", { name: /Phoenix'in sesi/ }));
    await userEvent.click(screen.getByText("Erkek 2"));
    await userEvent.click(screen.getByRole("button", { name: "Dinle" }));
    expect(sesli.soyle.mock.lastCall?.slice(1)).toEqual(["M2", "tr"]);

    await userEvent.click(screen.getByText("Ekranda yazı"));
    expect(kayitliSesli("tr")).toMatchObject({ cevap: "yazi", ses: "M2" });
    await userEvent.click(screen.getByRole("button", { name: "Ortaya al" }));
    expect(sesli.cevabiOrtala).toHaveBeenCalledOnce();
  });
});

describe("the answer's window", () => {
  it("shows the answer, says how large it is, and is moved by its head", async () => {
    render(<CevapUygulama kabuk={sesli} />);
    await act(async () => {});
    act(() =>
      goster({ question: "hava nasıl", text: "Saat **beş**.", is_whole: false, asks: false }),
    );

    expect(screen.getByText("beş").tagName).toBe("STRONG");
    expect(screen.getByRole("img", { name: "Yazıyor" })).toBeTruthy();
    expect(sesli.cevabiYerlestir).toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText("hava nasıl"), { button: 0 });
    expect(sesli.cevabiTasi).toHaveBeenCalledOnce();

    const kapat = screen.getByRole("button", { name: "Kapat" });
    fireEvent.pointerDown(kapat, { button: 0 });
    fireEvent.click(kapat);
    expect(sesli.cevabiTasi).toHaveBeenCalledOnce();
    expect(sesli.cevabiKapat).toHaveBeenCalledOnce();

    act(() => goster({ question: "hava nasıl", text: "Saat beş.", is_whole: true, asks: false }));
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
