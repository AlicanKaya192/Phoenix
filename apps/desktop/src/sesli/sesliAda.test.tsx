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
const ACIK: SesliAyari = { acik: true, dil: "tr", cevap: "sesli", ses: "F1" };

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
  soyle: vi.fn(async (_metin: string | null, _ses: string, _dil: string) => true),
  sus: vi.fn(async () => {}),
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

  it("listens before everything else, asks, and says the answer without the user's keys", async () => {
    act(() => duy({ told: "called" }));
    expect(screen.getByText("Dinliyorum")).toBeTruthy();
    expect(dikkat()).toBe("called");

    act(() => duy({ told: "wants", text: "saat kaç" }));
    expect(screen.getByText("Duydum")).toBeTruthy();
    expect(screen.getByText("saat kaç")).toBeTruthy();
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    // Nobody has a switch to press while speaking: the chat is recorded without a question.
    expect(baslat).toMatchObject({
      params: { prompt: "saat kaç", choices: { note: { answer: "yes" } } },
    });

    olay({ type: "user_message", text: "saat kaç" });
    olay({ type: "assistant_typing", text: "Saat" });
    olay({ type: "assistant_typing", text: "Saat beş. Ba" });
    expect(sesli.soyle.mock.lastCall).toEqual(["Saat beş.", "F1", "tr"]);
    act(() => ses({ told: "speaking" }));
    olay({ type: "assistant_text", text: "Saat beş. Başka?" });
    expect(sesli.soyle.mock.lastCall?.[0]).toBe("Başka?");
    olay({ type: "turn_finished", is_error: false, context: null });

    expect(screen.getByText("Cevabı söylüyorum")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sustur" }));
    expect(sesli.sus).toHaveBeenCalledOnce();
    act(() => ses({ told: "quiet" }));
    expect(screen.queryByText("Cevabı söylüyorum")).toBeNull();
    expect(dikkat()).toBe("none");
  });

  it("records nothing of a chat where the user wants none recorded", async () => {
    localStorage.setItem("phoenix.kayitTercihi", "hic");
    act(() => duy({ told: "wants", text: "saat kaç" }));
    await bekle();
    const [baslat] = istek.mock.calls
      .map(([biri]) => biri)
      .filter(({ method }) => method === "start_scratch_session");
    expect(baslat).toMatchObject({ params: { choices: { note: { answer: "no" } } } });
  });

  it("never answers a permission by voice, and lets the card stand before the talk", async () => {
    act(() => duy({ told: "wants", text: "temizle" }));
    await bekle();
    olay({ type: "user_message", text: "temizle" });
    olay({ type: "assistant_text", text: "Bakıyorum." });
    olay({
      type: "permission_requested",
      request_id: "i-1",
      fingerprint: "iz",
      tool_use_id: null,
      tool: "Bash",
      input: { command: "npm test" },
      risk: "normal",
    });
    act(() => ses({ told: "speaking" }));

    expect(screen.getByText("npm test")).toBeTruthy();
    act(() => ses({ told: "quiet" }));
    act(() => duy({ told: "wants", text: "izin ver" }));
    await bekle();

    const gidenler = istek.mock.calls.map(([biri]) => biri.method);
    expect(gidenler).toContain("send_message");
    expect(gidenler).not.toContain("answer_permission");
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
      goster({ question: "saat kaç", text: "Saat **beş**.", is_whole: false, asks: false }),
    );

    expect(screen.getByText("beş").tagName).toBe("STRONG");
    expect(screen.getByRole("img", { name: "Yazıyor" })).toBeTruthy();
    expect(sesli.cevabiYerlestir).toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText("saat kaç"), { button: 0 });
    expect(sesli.cevabiTasi).toHaveBeenCalledOnce();

    const kapat = screen.getByRole("button", { name: "Kapat" });
    fireEvent.pointerDown(kapat, { button: 0 });
    fireEvent.click(kapat);
    expect(sesli.cevabiTasi).toHaveBeenCalledOnce();
    expect(sesli.cevabiKapat).toHaveBeenCalledOnce();

    act(() => goster({ question: "saat kaç", text: "Saat beş.", is_whole: true, asks: false }));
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
