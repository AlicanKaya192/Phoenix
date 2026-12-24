import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BekleyenSoru } from "../adaSor/useAdaSor";
import type { KulakHaberi, SesHaberi } from "./kabuk";
import { kayitliSesli, type SesliAyari, sesliyiKaydet } from "./sesliAyari";
import { soylenenCevap } from "./sorulan";
import { soylenecek } from "./soylenecek";
import { useSesliSohbet } from "./useSesliSohbet";

describe("what is kept of the choices", () => {
  const depo = (deger: string | null) => ({ getItem: () => deger });

  it("listens to nobody who did not ask for it, whatever is kept", () => {
    expect(kayitliSesli("tr", depo(null))).toEqual({
      acik: false,
      dil: "tr",
      cevap: "sesli",
      ses: "F1",
    });
    expect(kayitliSesli("de", depo("{bozuk")).acik).toBe(false);
    const bozuk = '{"acik":"evet","dil":"fr","cevap":1,"ses":"../F1"}';
    expect(kayitliSesli("de", depo(bozuk))).toEqual({
      acik: false,
      dil: "en",
      cevap: "sesli",
      ses: "F1",
    });
  });

  it("comes back as it was chosen", () => {
    const ayar: SesliAyari = { acik: true, dil: "en", cevap: "yazi", ses: "M4" };
    const setItem = vi.fn();
    sesliyiKaydet(ayar, { setItem });
    expect(kayitliSesli("tr", depo(setItem.mock.calls[0]?.[1]))).toEqual(ayar);
  });
});

describe("what can be said of an answer that grows", () => {
  it("is whole sentences, and the rest at the end", () => {
    expect(soylenecek("Paint'i aç", 0, false)).toEqual({ metin: "", sonra: 0 });
    const yanit = "Paint açık. Sürüm 3.14 iy";
    expect(soylenecek(yanit, 0, false)).toEqual({ metin: "Paint açık.", sonra: 12 });
    expect(soylenecek(`${yanit}i`, 12, true)).toEqual({ metin: "Sürüm 3.14 iyi", sonra: 26 });
  });

  it("holds code back until its block is closed", () => {
    const acik = "Bunu çalıştır:\n```sh\nls. \n";
    expect(soylenecek(acik, 0, false).metin).toBe("Bunu çalıştır:");
    const { metin, sonra } = soylenecek(`${acik}\`\`\`\nOldu.\n`, 15, false);
    expect(metin).toBe("```sh\nls. \n```\nOldu.");
    expect(sonra).toBe(`${acik}\`\`\`\nOldu.\n`.length);
  });
});

const secenek = (label: string) => ({ label, description: "" });

describe("an answer to the agent's question by voice", () => {
  const cevap = (metin: string, etiketler: string[], multi_select = false) =>
    soylenenCevap({ options: etiketler.map(secenek), multi_select }, metin);
  const KAYIT = ["Evet, kaydet (önerilen)", "Hayır, kaydetme"];

  it("is the choice that was named, by its name or its place", () => {
    expect(cevap("Hayır.", KAYIT)).toBe(KAYIT[1]);
    expect(cevap("evet kaydet lütfen", KAYIT)).toBe(KAYIT[0]);
    expect(cevap("İkincisi", KAYIT)).toBe(KAYIT[1]);
    expect(cevap("the first one", ["React", "Vue"])).toBe("React");
    expect(cevap("React ve Vue", ["React", "Vue", "Svelte"], true)).toBe("React, Vue");
  });

  it("is what the user said where it names no choice, or more than one", () => {
    expect(cevap("Evet ya da hayır, sen seç", KAYIT)).toBe("Evet ya da hayır, sen seç");
    expect(cevap("bir de testleri çalıştır sonra", KAYIT)).toBe("bir de testleri çalıştır sonra");
    expect(cevap("Beşincisi", KAYIT)).toBe("Beşincisi");
    expect(cevap("Evetlemek", KAYIT)).toBe("Evetlemek");
  });
});

describe("speaking with Phoenix", () => {
  let duy: (haber: KulakHaberi) => void;
  let ses: (haber: SesHaberi) => void;
  let an = 0;
  const simdi = () => an;
  const kabuk = {
    kulagiDinle: vi.fn(async (haber: typeof duy) => {
      duy = haber;
    }),
    sesiDinle: vi.fn(async (haber: typeof ses) => {
      ses = haber;
    }),
    kulagaSoyle: vi.fn(async (_: string) => {}),
    soyle: vi.fn(async (_metin: string | null, _ses: string, _dil: string) => true),
    sus: vi.fn(async () => {}),
    cevabiGoster: vi.fn(async (_: unknown, _gizle: boolean) => {}),
  };
  const SOR = {
    sor: vi.fn<(istem: string, yeni: boolean) => boolean>(),
    soru: null as string | null,
    yanit: "",
    suruyor: false,
    yaziliyor: false,
    yolda: false,
    sorun: null as "baslamadi" | null,
    sorulan: null as BekleyenSoru | null,
    cevapla: vi.fn(),
  };
  const SESLI: SesliAyari = { acik: true, dil: "tr", cevap: "sesli", ses: "F2" };
  const kur = (ayar: SesliAyari = SESLI) =>
    renderHook(
      ({ sor }) =>
        useSesliSohbet({ kabuk, sor, ayar, arayuzDili: "tr", paylasimdaGizle: true, simdi }),
      {
        initialProps: { sor: SOR },
      },
    );
  const soylenenler = () =>
    kabuk.soyle.mock.calls.flatMap(([metin]) => (metin === null ? [] : [metin]));

  beforeEach(() => {
    vi.clearAllMocks();
    kabuk.soyle.mockResolvedValue(true);
    SOR.sor.mockReturnValue(true);
    an = 1_000;
  });

  it("listens at the name and hands on what is wanted", () => {
    const { result } = kur();
    expect(result.current.hal.tur).toBe("yok");
    act(() => duy({ told: "called" }));
    expect(result.current.hal.tur).toBe("dinliyor");
    // The voice gets ready meanwhile, without a word.
    expect(kabuk.soyle.mock.calls).toEqual([[null, "F2", "tr"]]);

    act(() => duy({ told: "wants", text: "Paint'i aç" }));
    expect(result.current.hal.tur).toBe("yok");
    expect(SOR.sor.mock.calls).toEqual([["Paint'i aç", true]]);
  });

  it("goes on in the same chat for a while, then begins another", () => {
    kur();
    act(() => duy({ told: "wants", text: "bir" }));
    an += 9 * 60_000;
    act(() => duy({ told: "wants", text: "iki" }));
    an += 11 * 60_000;
    act(() => duy({ told: "wants", text: "üç" }));
    expect(SOR.sor.mock.calls.map(([, yeni]) => yeni)).toEqual([true, false, true]);
  });

  it("says the answer sentence by sentence, and none of it twice", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "Paint'i aç" }));
    rerender({ sor: { ...SOR, soru: "Paint'i aç", yolda: true } });
    expect(result.current.hal).toEqual({ tur: "duydu", metin: "Paint'i aç" });
    const surer = { ...SOR, soru: "Paint'i aç", suruyor: true, yaziliyor: true };
    rerender({ sor: { ...surer, yanit: "Açtım. Şimdi" } });
    rerender({ sor: { ...surer, yanit: "Açtım. Şimdi çiziyorum. " } });
    expect(result.current.suruyor).toBe(true);
    rerender({ sor: { ...surer, yanit: "Açtım. Şimdi çiziyorum. Oldu", yaziliyor: false } });
    rerender({ sor: { ...surer, yanit: "Açtım. Şimdi çiziyorum. Oldu", suruyor: false } });

    expect(soylenenler()).toEqual(["Açtım.", "Şimdi çiziyorum.", "Oldu"]);
    expect(kabuk.cevabiGoster).not.toHaveBeenCalled();
    expect(result.current.suruyor).toBe(false);
  });

  it("does not listen to itself, and is quiet when told", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "anlat" }));
    act(() => ses({ told: "speaking" }));
    expect(result.current.hal.tur).toBe("konusuyor");
    expect(kabuk.kulagaSoyle.mock.lastCall).toEqual(["pause"]);

    act(() => result.current.sustur());
    expect(kabuk.sus).toHaveBeenCalledOnce();
    rerender({ sor: { ...SOR, soru: "anlat", yanit: "Bir varmış. Bir yokmuş. ", suruyor: true } });
    expect(soylenenler()).toEqual([]);
    act(() => ses({ told: "quiet" }));
    expect(kabuk.kulagaSoyle.mock.lastCall).toEqual(["resume"]);
    expect(result.current.hal.tur).toBe("yok");
  });

  const SORULAN = {
    type: "question_asked",
    request_id: "s-1",
    fingerprint: "iz",
    questions: [
      { question: "Kaydedilsin mi?", options: [secenek("Evet"), secenek("Hayır")] },
      { question: "Adı ne olsun?", options: [] },
    ],
  } as unknown as BekleyenSoru;

  it("asks what the agent asks, and takes what is said next as the answer", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "not al" }));
    const surer = { ...SOR, soru: "not al", suruyor: true };
    rerender({ sor: { ...surer, yanit: "Bakayım." } });
    rerender({ sor: { ...surer, yanit: "Bakayım.", sorulan: SORULAN } });
    expect(soylenenler()).toEqual(["Bakayım.", "Kaydedilsin mi?\nSeçenekler:\n- Evet\n- Hayır"]);
    act(() => ses({ told: "speaking" }));
    expect(result.current.hal.tur).toBe("konusuyor");
    act(() => ses({ told: "quiet" }));
    // Now it listens without its name.
    expect(kabuk.kulagaSoyle.mock.calls.slice(-2)).toEqual([["resume"], ["open"]]);
    expect(result.current.hal.tur).toBe("dinliyor");

    act(() => duy({ told: "wants", text: "Hayır." }));
    expect(SOR.cevapla).not.toHaveBeenCalled();
    expect(soylenenler().at(-1)).toBe("Adı ne olsun?");
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    act(() => duy({ told: "wants", text: "Alışveriş" }));

    const cevaplar = { "Kaydedilsin mi?": "Hayır", "Adı ne olsun?": "Alışveriş" };
    expect(SOR.cevapla.mock.calls).toEqual([[SORULAN, cevaplar]]);
    expect(SOR.sor).toHaveBeenCalledOnce();
    // What the agent says after that opens the ear no more.
    kabuk.kulagaSoyle.mockClear();
    rerender({ sor: { ...surer, yanit: "Bakayım.\n\nOldu.", suruyor: false } });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    expect(kabuk.kulagaSoyle.mock.calls).toEqual([["pause"], ["resume"]]);
  });

  it("writes the agent's question too, and listens at once", () => {
    const { rerender } = kur({ ...SESLI, cevap: "yazi" });
    act(() => duy({ told: "wants", text: "not al" }));
    rerender({ sor: { ...SOR, soru: "not al", suruyor: true, sorulan: SORULAN } });
    expect(kabuk.cevabiGoster.mock.lastCall?.[0]).toEqual({
      question: "not al",
      text: "Kaydedilsin mi?\nSeçenekler:\n- Evet\n- Hayır",
      is_whole: true,
      asks: true,
    });
    expect(kabuk.kulagaSoyle.mock.calls).toEqual([["open"]]);
  });

  it("writes the answer on the screen instead, as it grows", () => {
    const { rerender } = kur({ ...SESLI, cevap: "yazi" });
    act(() => duy({ told: "called" }));
    act(() => duy({ told: "wants", text: "saat kaç" }));
    rerender({ sor: { ...SOR, soru: "saat kaç", yanit: "Saat", suruyor: true } });
    rerender({ sor: { ...SOR, soru: "saat kaç", yanit: "Saat beş.", suruyor: false } });

    expect(kabuk.soyle).not.toHaveBeenCalled();
    expect(kabuk.cevabiGoster.mock.calls).toEqual([
      [{ question: "saat kaç", text: "Saat", is_whole: false, asks: false }, true],
      [{ question: "saat kaç", text: "Saat beş.", is_whole: true, asks: false }, true],
    ]);
  });

  it("writes it too where the voice cannot speak", async () => {
    kabuk.soyle.mockResolvedValue(false);
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "saat kaç" }));
    await act(async () =>
      rerender({ sor: { ...SOR, soru: "saat kaç", yanit: "Saat beş.", suruyor: false } }),
    );
    expect(kabuk.cevabiGoster.mock.lastCall?.[0]).toMatchObject({ text: "Saat beş." });
  });

  it("leaves the answers alone that were not asked for aloud", () => {
    const { rerender } = kur();
    rerender({ sor: { ...SOR, soru: "yazılı", yanit: "Cevap.", suruyor: false } });
    expect(soylenenler()).toEqual([]);
    expect(kabuk.cevabiGoster).not.toHaveBeenCalled();
  });

  it("tells for a while why the question did not go", () => {
    vi.useFakeTimers();
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "saat kaç" }));
    rerender({ sor: { ...SOR, sorun: "baslamadi" } });
    expect(result.current.hal).toEqual({ tur: "gitmedi", neden: "baslamadi" });
    act(() => vi.advanceTimersByTime(8_000));
    expect(result.current.hal.tur).toBe("yok");
    vi.useRealTimers();
  });
});
