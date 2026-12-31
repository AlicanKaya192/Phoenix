import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdaSorDurumu, BekleyenSoru } from "../adaSor/useAdaSor";
import type { YanSonuc } from "../adaSor/useYanSoru";
import { BILGISAYAR_GEREK, ONA_DEGIL } from "../durum/yanSozler";
import { type HemenIstek, type HemenSonuc, saatSozu } from "./anlikEmir";
import type { DikteHaberi, KulakDurumu, KulakHaberi, SesHaberi } from "./kabuk";
import {
  beklemeTuru,
  bosSozMu,
  cekilMi,
  durMu,
  durVeSonra,
  iseEkMi,
  izinYaniti,
  KARSILIKLAR,
  kendiSozsuz,
  kendiSozuMu,
  mikrofonKapatMi,
  sonSozMu,
  susMu,
  topluOnay,
  yineSorMu,
} from "./karsiliklar";
import { kayitliSesli, type SesliAyari, sesliyiKaydet } from "./sesliAyari";
import { soylenenCevap } from "./sorulan";
import { isSonu, soylenecek } from "./soylenecek";
import { hazirTepkiler, tepkiler } from "./tepki";
import { type SesliIzin, useSesliSohbet } from "./useSesliSohbet";

describe("what is kept of the choices", () => {
  const depo = (deger: string | null) => ({ getItem: () => deger });

  it("listens to nobody who did not ask for it, whatever is kept", () => {
    expect(kayitliSesli("tr", depo(null))).toEqual({
      acik: false,
      dil: "tr",
      cevap: "sesli",
      ses: "F1",
      sormadan: true,
      mikrofonKapali: false,
      mikrofonTusu: null,
    });
    expect(kayitliSesli("de", depo("{bozuk")).acik).toBe(false);
    const bozuk = '{"acik":"evet","dil":"nl","cevap":1,"ses":"../F1"}';
    expect(kayitliSesli("de", depo(bozuk))).toEqual({
      acik: false,
      dil: "en",
      cevap: "sesli",
      ses: "F1",
      sormadan: true,
      mikrofonKapali: false,
      mikrofonTusu: null,
    });
  });

  it("keeps the keys for the microphone, also those of the three there were", () => {
    const tusu = (mikrofonTusu: unknown) =>
      kayitliSesli("tr", depo(JSON.stringify({ mikrofonTusu }))).mikrofonTusu;
    const f9 = { ctrl: true, alt: false, shift: true, tus: "F9" };
    expect(tusu("ctrl_shift")).toEqual(f9);
    expect(tusu(f9)).toEqual(f9);
    expect(tusu({ alt: true, tus: "m" })).toEqual({
      ctrl: false,
      alt: true,
      shift: false,
      tus: "m",
    });
    for (const bozuk of ["kapali", 3, {}, { tus: "m" }, { ctrl: true, tus: "Escape" }]) {
      expect(tusu(bozuk)).toBeNull();
    }
  });

  it("keeps a man's voice for who had chosen one of the five there were", () => {
    for (const [eski, yeni] of [
      ["M1", "M4"],
      ["M4", "M4"],
      ["F3", "F1"],
      ["M9", "F1"],
    ]) {
      expect(kayitliSesli("tr", depo(JSON.stringify({ ses: eski }))).ses).toBe(yeni);
    }
  });

  it("comes back as it was chosen", () => {
    const ayar: SesliAyari = {
      acik: true,
      dil: "en",
      cevap: "yazi",
      ses: "M4",
      sormadan: false,
      mikrofonKapali: false,
      mikrofonTusu: null,
    };
    const setItem = vi.fn();
    sesliyiKaydet(ayar, { setItem });
    expect(kayitliSesli("tr", depo(setItem.mock.calls[0]?.[1]))).toEqual(ayar);
  });
});

describe("what is said once work is done", () => {
  it.each([
    [
      "Paint'te büyük bir ağaç çizdim: yeşil bir taç ve kahverengi bir gövde. Kaydetmedim. Yeni sayfa için Ctrl+N'i gönderemedim.",
      "Paint'te büyük bir ağaç çizdim.",
    ],
    ["Kırmızı araba çizildi. Gövde kırmızı, tavan siyah kenarlı.", "Kırmızı araba çizildi."],
    ["İsteğiniz yapıldı.", "İsteğiniz yapıldı."],
    ["Sürüm 3.14 kuruldu.\n\n- a\n- b", "Sürüm 3.14 kuruldu."],
    ["Dolar şu an: 51,63 lira.", "Dolar şu an: 51,63 lira."],
    ["Dr. Ahmet'e yazdım. Cevap gelmedi.", "Dr. Ahmet'e yazdım."],
    ["Raporun 3. sayfasını açtım. Başka?", "Başka?"],
    ["Raporun 3. sayfasını açtım. Kaydetmedim.", "Raporun 3. sayfasını açtım."],
    // What it asks is what matters.
    ["Tuvalde bir çizim var. Kaydetmeden kapatayım mı?", "Kaydetmeden kapatayım mı?"],
    ["", ""],
  ])("is no more than its first words: %s", (metin, soz) => {
    expect(isSonu(metin)).toBe(soz);
  });
});

describe("what can be said of an answer that grows", () => {
  it("is whole sentences, and the rest at the end", () => {
    expect(soylenecek("Paint'i aç, ev çiz", 0, false)).toEqual({ metin: "", sonra: 0 });
    const yanit = "Paint açık. Sürüm 3.14 iy";
    expect(soylenecek(yanit, 0, false)).toEqual({ metin: "Paint açık.", sonra: 12 });
    expect(soylenecek(`${yanit}i`, 12, true)).toEqual({ metin: "Sürüm 3.14 iyi", sonra: 26 });
  });

  it("cuts neither after a short word nor in the middle of a place in a row", () => {
    const bak = (yanit: string) => soylenecek(yanit, 0, false).metin;
    expect(bak("Büyüme 3. ")).toBe("");
    expect(bak("Büyüme 3. çeyrekte arttı. Sonra")).toBe("Büyüme 3. çeyrekte arttı.");
    expect(bak("Puanı 5. Sonra durdu")).toBe("Puanı 5.");
    expect(bak("Bunu Dr. ")).toBe("");
    expect(bak("Bunu Dr. Ahmet yazdı. Ve")).toBe("Bunu Dr. Ahmet yazdı.");
    expect(bak("Bir kadr. Sonra")).toBe("Bir kadr.");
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

describe("being sent away in the middle of other words", () => {
  it.each([
    "Ya sana bir şey demedim, geri çekil.",
    "Tamam geri çekin.",
    "Sana demedim.",
    "Kafanı siçim senin, tam geri çekil.",
  ])("%s", (soz) => expect(cekilMi(soz)).toBe(true));
  it.each(["Paint'i geri çekme.", "Sana bir şey sorayım.", "Fotoğrafı geri çek."])(
    "not %s",
    (soz) => expect(cekilMi(soz)).toBe(false),
  );
  it("a word is no sound", () => {
    expect(["Evet.", "Aç", "O ne?", "Dur..", "Müzik aç..."].some(bosSozMu)).toBe(false);
  });
});

describe("speaking with Phoenix", () => {
  let duy: (haber: KulakHaberi) => void;
  let ses: (haber: SesHaberi) => void;
  let yaz: (haber: DikteHaberi) => void;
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
    hazirla: vi.fn(async (_metinler: readonly string[], _ses: string, _dil: string) => true),
    soyle: vi.fn(async (_metin: string, _ses: string, _dil: string) => true),
    sus: vi.fn(async () => {}),
    sozeDevam: vi.fn(async () => {}),
    hemenYap: vi.fn(async (_: HemenIstek): Promise<HemenSonuc> => ({ told: "unknown" })),
    cevabiGoster: vi.fn(async (_: unknown, _gizle: boolean) => {}),
    dikteBaslat: vi.fn(
      async (_dil: string, haber: (olan: DikteHaberi) => void): Promise<KulakDurumu> => {
        yaz = haber;
        return "started";
      },
    ),
    dikteBitir: vi.fn(async () => {}),
  };
  const SOR = {
    sor: vi.fn<AdaSorDurumu["sor"]>(),
    devamEt: vi.fn<(ad: string | null) => string | null>(),
    baskaProje: () => null,
    soru: null as string | null,
    yazildi: false,
    yanit: "",
    sonuc: 0,
    isYapti: false,
    suruyor: false,
    yaziliyor: false,
    yolda: false,
    sorun: null as "baslamadi" | null,
    sorulan: null as BekleyenSoru | null,
    cevapla: vi.fn(),
    durdur: vi.fn(),
    isDurumu: vi.fn<() => string | null>(() => null),
    ajan: "claude" as "claude" | "codex",
    kullanilan: { ajan: "claude" as const, ad: null, caba: null, model: null },
    modeller: new Map(),
    olacagi: vi.fn<AdaSorDurumu["olacagi"]>(),
    modelDegistir: vi.fn<AdaSorDurumu["modelDegistir"]>(),
    ayril: vi.fn(),
    oncekineDon: vi.fn(),
    klasoru: () => null,
  };
  const YAN = {
    sor: vi.fn<(istem: string, yanina?: string) => void>(),
    durdur: vi.fn(),
    kaldir: vi.fn(),
    yolda: null as string | null,
    suruyor: false,
    sonuclar: [] as readonly YanSonuc[],
  };
  const SESLI: SesliAyari = {
    acik: true,
    dil: "tr",
    cevap: "sesli",
    ses: "M4",
    sormadan: true,
    mikrofonKapali: false,
    mikrofonTusu: null,
  };
  const onIzin = vi.fn();
  const onSormadan = vi.fn();
  const onBilgisayarAc = vi.fn(async () => {});
  const onMikrofonKapat = vi.fn();
  interface Girdi {
    sor: typeof SOR;
    izin?: SesliIzin;
    yan?: typeof YAN;
  }
  const kur = (ayar: SesliAyari = SESLI) =>
    renderHook(
      ({ sor, izin, yan = YAN }: Girdi) =>
        useSesliSohbet({
          kabuk,
          sor,
          yan,
          ayar,
          arayuzDili: "tr",
          paylasimdaGizle: true,
          izin,
          onIzin,
          onSormadan,
          onBilgisayarAc,
          simdi,
        }),
      {
        initialProps: { sor: SOR } as Girdi,
      },
    );
  const soylenenler = () => kabuk.soyle.mock.calls.map(([metin]) => metin);
  const emirler = () => kabuk.kulagaSoyle.mock.calls.map(([emir]) => emir);

  beforeEach(() => {
    vi.clearAllMocks();
    kabuk.soyle.mockResolvedValue(true);
    an = 1_000;
  });

  it("hears and answers in the language that was chosen for it", async () => {
    kur({ ...SESLI, dil: "de" });
    await act(async () => duy({ told: "wants", text: "Wie spät ist es?" }));
    expect(soylenenler().at(-1)).toMatch(/^Es ist .+ Uhr\.$/);
    expect(kabuk.soyle.mock.lastCall?.[2]).toBe("de");
    expect(SOR.sor).not.toHaveBeenCalled();

    await act(async () => duy({ told: "wants", text: "Schreibe ein Gedicht über den Regen." }));
    expect(SOR.sor.mock.lastCall?.[0]).toBe("Schreibe ein Gedicht über den Regen.");
  });

  describe("what stood in the way on 25 December", () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => localStorage.clear());
    const ACAYIM_MI = KARSILIKLAR.tr.bilgisayarAcayimMi;
    const sordur = async (sor: Partial<typeof SOR> = {}, ayar = { ...SESLI, sormadan: false }) => {
      const kurulan = kur(ayar);
      act(() => duy({ told: "wants", text: "YouTube'dan sakin bir müzik aç." }));
      const soru = "YouTube'dan sakin bir müzik aç.";
      const biten = { ...SOR, ...sor, soru, yanit: BILGISAYAR_GEREK };
      await act(async () => kurulan.rerender({ sor: biten }));
      return kurulan;
    };

    it("asks whether to switch the computer on, and does the wish after a yes", async () => {
      await sordur();
      expect(soylenenler()).toEqual([ACAYIM_MI]);
      SOR.sor.mockClear();
      await act(async () => duy({ told: "wants", text: "Evet, aç." }));
      expect(onBilgisayarAc).toHaveBeenCalledTimes(1);
      expect(SOR.sor).toHaveBeenCalledWith("YouTube'dan sakin bir müzik aç.", false);
    });

    it("switches it on by itself where the user wants no questions for what they say", async () => {
      const { rerender } = await sordur({}, SESLI);
      expect(onBilgisayarAc).toHaveBeenCalledTimes(1);
      expect(soylenenler()).toEqual([KARSILIKLAR.tr.bilgisayarAcildi]);
      expect(emirler()).toEqual([]);
      const soru = "YouTube'dan sakin bir müzik aç.";
      expect(SOR.sor.mock.calls).toEqual([
        [soru, false],
        [soru, false],
      ]);
      // Where that was of no use it says so, and does not go round in circles.
      await act(async () => rerender({ sor: { ...SOR, soru, yolda: true } }));
      await act(async () => rerender({ sor: { ...SOR, soru, yanit: BILGISAYAR_GEREK } }));
      expect(onBilgisayarAc).toHaveBeenCalledTimes(1);
      expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.bilgisayarAcilmadi);
    });

    it("does the same for what is asked beside the work, and never says the sign aloud", async () => {
      const { rerender } = kur();
      const soru = "YouTube'da video aç.";
      const sonuclar = [{ tur: "bilgisayar", soru } as const];
      await act(async () => rerender({ sor: SOR, yan: { ...YAN, sonuclar } }));
      expect(YAN.sor.mock.calls).toEqual([[soru]]);
      expect(soylenenler()).toEqual([KARSILIKLAR.tr.bilgisayarAcildi]);
      expect(YAN.kaldir).not.toHaveBeenCalled();
    });

    it.each(["Hayır.", "Arkada yap.", "Bilgisayarımı kullanma."])(
      "does it behind after a no such as %s, and says where that cannot be done",
      async (hayir) => {
        const { rerender } = await sordur();
        SOR.sor.mockClear();
        await act(async () => duy({ told: "wants", text: hayir }));
        expect(onBilgisayarAc).not.toHaveBeenCalled();
        const soru = "YouTube'dan sakin bir müzik aç.";
        expect(SOR.sor.mock.calls).toEqual([
          [soru, false, expect.stringContaining("do not want their computer used")],
        ]);
        expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.arkadaYapiyorum);

        await act(async () => rerender({ sor: { ...SOR, soru, yolda: true } }));
        await act(async () => rerender({ sor: { ...SOR, soru, yanit: BILGISAYAR_GEREK } }));
        expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.arkadaOlmaz);
        expect(SOR.sor).toHaveBeenCalledTimes(1);
      },
    );

    it("switches it on at 'use my computer'", async () => {
      await sordur();
      await act(async () => duy({ told: "wants", text: "Bilgisayarımı kullan." }));
      expect(onBilgisayarAc).toHaveBeenCalledTimes(1);
    });

    it("does nothing where the user gives it up, and where nobody answers", async () => {
      await sordur();
      SOR.sor.mockClear();
      await act(async () => duy({ told: "wants", text: "Vazgeçtim." }));
      expect(onBilgisayarAc).not.toHaveBeenCalled();
      expect(SOR.sor).not.toHaveBeenCalled();
      expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.vazgecildi);

      await sordur();
      an += 60_000;
      await act(async () => duy({ told: "wants", text: "Evet." }));
      expect(onBilgisayarAc).not.toHaveBeenCalled();
    });

    it("begins a new chat with Codex, which takes tools only at its start", async () => {
      await sordur({ ajan: "codex" });
      SOR.sor.mockClear();
      await act(async () => duy({ told: "wants", text: "Evet." }));
      expect(SOR.sor).toHaveBeenCalledWith("YouTube'dan sakin bir müzik aç.", true);
    });

    it("is quiet where what was heard was not for it", async () => {
      const { rerender } = kur();
      act(() => duy({ told: "wants", text: "Ya çok güldüm ona dün akşam." }));
      const biten = { ...SOR, soru: "Ya çok güldüm ona dün akşam.", yanit: ONA_DEGIL };
      await act(async () => rerender({ sor: biten }));
      expect(soylenenler()).toEqual([]);
      expect(kabuk.cevabiGoster).not.toHaveBeenCalled();
    });

    it("asks no agent about a sound or a broken word", async () => {
      kur();
      for (const text of ["Hmm.", "At...", "Ama...", "ııkııı"]) {
        await act(async () => duy({ told: "wants", text }));
      }
      expect(SOR.sor).not.toHaveBeenCalled();
    });

    it("tells the agent what Phoenix opened itself, once", async () => {
      kur();
      kabuk.hemenYap.mockResolvedValueOnce({ told: "done" });
      await act(async () => duy({ told: "wants", text: "YouTube aç." }));
      await act(async () => duy({ told: "wants", text: "Oradan sakin bir müzik aç." }));
      const [, , yanina] = SOR.sor.mock.calls[0] ?? [];
      expect(yanina).toContain("“YouTube aç.”: opened https://www.youtube.com/");
      expect(yanina).toContain("do not open it again");
      await act(async () => duy({ told: "wants", text: "Şimdi de başka bir tane çal." }));
      expect(SOR.sor).toHaveBeenLastCalledWith("Şimdi de başka bir tane çal.", false);
    });

    it("tells it again where the wish has to be sent again", async () => {
      const { rerender } = kur();
      kabuk.hemenYap.mockResolvedValueOnce({ told: "done" });
      await act(async () => duy({ told: "wants", text: "YouTube aç." }));
      const soru = "Oradan sakin bir müzik aç.";
      await act(async () => duy({ told: "wants", text: soru }));
      await act(async () => rerender({ sor: { ...SOR, soru, yanit: BILGISAYAR_GEREK } }));
      expect(onBilgisayarAc).toHaveBeenCalledTimes(1);
      expect(SOR.sor).toHaveBeenCalledTimes(2);
      expect(SOR.sor.mock.calls[1]?.[2]).toContain("opened https://www.youtube.com/");
    });

    it("tells the agent beside the work too", async () => {
      const { rerender } = kur();
      act(() => duy({ told: "wants", text: "Raporu yaz." }));
      const surer = { ...SOR, soru: "Raporu yaz.", suruyor: true };
      act(() => rerender({ sor: surer }));
      kabuk.hemenYap.mockResolvedValueOnce({ told: "done" });
      await act(async () => duy({ told: "wants", text: "YouTube aç." }));
      const soru = "Doomsday fragmanını bul ve oynat.";
      await act(async () => duy({ told: "wants", text: soru }));
      expect(YAN.sor.mock.calls[0]?.[0]).toBe(soru);
      expect(YAN.sor.mock.calls[0]?.[1]).toContain("opened https://www.youtube.com/");
      // It was about the work after all: the agent at it has to know the same.
      const sonuclar = [{ tur: "ise", soru } as const];
      await act(async () => rerender({ sor: surer, yan: { ...YAN, sonuclar } }));
      expect(SOR.sor.mock.calls.at(-1)?.[2]).toContain("opened https://www.youtube.com/");
    });

    it("opens a program that is there, whatever browser sites are wanted in", async () => {
      localStorage.setItem("phoenix.sesli.tarayici", "brave");
      kur();
      await act(async () => duy({ told: "wants", text: "Spotify aç." }));
      expect(kabuk.hemenYap).toHaveBeenLastCalledWith({
        do: "open",
        name: "spotify",
        address: "https://open.spotify.com/",
        browser: "brave",
      });
    });

    it("opens sites in the browser the user named, and tells the agent", async () => {
      kur();
      await act(async () =>
        duy({ told: "wants", text: "Edge kullanma. Brave tarayıcısını kullan." }),
      );
      expect(SOR.sor).not.toHaveBeenCalled();
      expect(soylenenler()).toEqual(["Tamam, siteleri Brave ile açarım."]);
      await act(async () => duy({ told: "wants", text: "YouTube aç." }));
      const address = "https://www.youtube.com/";
      expect(kabuk.hemenYap).toHaveBeenLastCalledWith({ do: "browse", browser: "brave", address });
      await act(async () => duy({ told: "wants", text: "Bana bir şarkı öner." }));
      expect(SOR.sor.mock.calls[0]?.[2]).toContain("websites in Brave");
    });
  });

  it("listens at the name and hands on what is wanted", () => {
    const { result } = kur();
    expect(result.current.hal.tur).toBe("yok");
    act(() => duy({ told: "called" }));
    expect(result.current.hal.tur).toBe("dinliyor");
    expect(kabuk.soyle).not.toHaveBeenCalled();

    act(() => duy({ told: "wants", text: "Paint'i aç, ev çiz" }));
    expect(result.current.hal.tur).toBe("yok");
    expect(SOR.sor.mock.calls).toEqual([["Paint'i aç, ev çiz", false]]);
  });

  it("goes on in the same chat until another is wanted", () => {
    kur();
    act(() => duy({ told: "wants", text: "bir" }));
    an += 5 * 3_600_000;
    act(() => duy({ told: "wants", text: "iki" }));
    act(() => duy({ told: "wants", text: "Yeni sohbet aç." }));
    expect(soylenenler()).toEqual(["Yeni sohbet, dinliyorum."]);
    act(() => duy({ told: "wants", text: "üç" }));
    act(() => duy({ told: "wants", text: "dört" }));
    act(() => duy({ told: "wants", text: "Yeni sohbet aç, beşi say." }));
    expect(SOR.sor.mock.calls).toEqual([
      ["bir", false],
      ["iki", false],
      ["üç", true],
      ["dört", false],
      ["beşi say.", true],
    ]);
  });

  it("goes on with the chat the user names, and says which it is", () => {
    const { rerender } = kur();
    SOR.devamEt.mockReturnValueOnce("Paint'te boş yere kırmızı bir araba çiz.");
    act(() => duy({ told: "wants", text: "Kırmızı araba sohbetinden devam et." }));
    expect(SOR.devamEt.mock.lastCall).toEqual(["kirmizi araba"]);
    expect(soylenenler().at(-1)).toBe(
      "Tamam, “Paint'te boş yere kırmızı bir araba” sohbetinden devam ediyoruz.",
    );

    SOR.devamEt.mockReturnValueOnce("Giriş");
    act(() => duy({ told: "wants", text: "Bu projeye devam edeceğiz, testleri çalıştır." }));
    expect(SOR.devamEt.mock.lastCall).toEqual([null]);
    expect(SOR.sor.mock.calls).toEqual([["testleri çalıştır.", false]]);

    SOR.devamEt.mockReturnValueOnce(null);
    act(() => duy({ told: "wants", text: "Uzay sohbetinden devam et." }));
    expect(soylenenler().at(-1)).toBe("Öyle bir sohbet bulamadım.");
    expect(SOR.sor).toHaveBeenCalledOnce();

    // While it works, that is said of the work.
    rerender({ sor: { ...SOR, soru: "testleri çalıştır.", suruyor: true } });
    act(() => duy({ told: "wants", text: "Bu projeye devam et." }));
    expect(SOR.devamEt).toHaveBeenCalledTimes(3);
    act(() => duy({ told: "wants", text: "Yeni sohbet aç." }));
    act(() => duy({ told: "wants", text: "bana fıkra anlat" }));
    expect(SOR.sor.mock.lastCall).toEqual(["bana fıkra anlat", true]);
  });

  it("says what it is about to do and what came of it, and nothing in between", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "sayfamda ne yazdığına bakarsan" }));
    const surer = { ...SOR, soru: "sayfamda ne yazdığına bakarsan", suruyor: true };
    rerender({ sor: { ...surer, yanit: "Sayfayı buldum." } });
    rerender({ sor: { ...surer, yanit: "Sayfayı buldum.\n\nŞimdi açıyorum.", sonuc: 17 } });
    rerender({
      sor: { ...surer, yanit: "Sayfayı buldum.\n\nŞimdi açıyorum.\n\nAçtım.", sonuc: 34 },
    });
    expect(soylenenler()).toEqual(["Sayfayı buldum."]);

    rerender({
      sor: {
        ...surer,
        yanit: "Sayfayı buldum.\n\nŞimdi açıyorum.\n\nAçtım.",
        sonuc: 34,
        suruyor: false,
      },
    });
    expect(soylenenler()).toEqual(["Sayfayı buldum.", "Açtım."]);
  });

  it("says in a word that it begins, another each time, and never the wish again", () => {
    vi.useFakeTimers();
    const { rerender } = kur();
    for (const [sira, soru] of ["grubu bul ve selam yaz", "dosyayı ona gönder"].entries()) {
      act(() => duy({ told: "wants", text: soru }));
      act(() => vi.advanceTimersByTime(1_000));
      expect(soylenenler()).toHaveLength(2 * sira + 1);
      const surer = { ...SOR, soru, suruyor: true };
      rerender({ sor: { ...surer, yanit: "Grubu bulup selam yazıyorum. " } });
      const sonuc = 30;
      rerender({ sor: { ...surer, isYapti: true, yanit: "Grubu bulup selam yazıyorum. ", sonuc } });
      expect(soylenenler()).toHaveLength(2 * sira + 1);
      const yanit = "Grubu bulup selam yazıyorum. \n\nİsteğiniz yapıldı.";
      rerender({ sor: { ...SOR, soru, isYapti: true, yanit, sonuc } });
      expect(soylenenler().at(-1)).toBe("İsteğiniz yapıldı.");
    }
    const [ilk, , ikinci] = soylenenler();
    expect(tepkiler("selam yaz", "tr")).toContain(ilk);
    expect(tepkiler("dosyayı gönder", "tr")).toContain(ikinci);
    expect(ilk).not.toBe(ikinci);
    vi.useRealTimers();
  });

  it("still says all of an answer that needs no work", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "on ikiyi beşle çarpıp hesapla" }));
    const surer = { ...SOR, soru: "on ikiyi beşle çarpıp hesapla" };
    rerender({ sor: { ...surer, suruyor: true, yaziliyor: true, yanit: "Altmış ediyor. Baş" } });
    rerender({ sor: { ...surer, yanit: "Altmış ediyor. Başka?" } });
    expect(soylenenler()).toEqual(["Altmış ediyor. Başka?"]);
  });

  it("says what the agent answers to a word put in while it works", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "ödevimi yap" }));
    const surer = { ...SOR, soru: "ödevimi yap", suruyor: true, isYapti: true };
    rerender({ sor: surer });
    kabuk.soyle.mockClear();
    act(() => duy({ told: "wants", text: "Kısa olsun." }));
    expect(SOR.sor).toHaveBeenLastCalledWith("Kısa olsun.", false);
    rerender({ sor: { ...surer, soru: "Kısa olsun.", yolda: true } });
    const duydu = { ...surer, soru: "Kısa olsun.", isYapti: false };
    rerender({ sor: { ...duydu, yaziliyor: true, yanit: "Tamam, kısa" } });
    expect(soylenenler()).toEqual([]);
    rerender({ sor: { ...duydu, yanit: "Tamam, kısa tutuyorum. Şimdi üçüncü sorudayım." } });
    expect(soylenenler()).toEqual(["Tamam, kısa tutuyorum."]);
    rerender({ sor: { ...duydu, isYapti: true, yanit: "Tamam, kısa tutuyorum.\n\nÜç." } });
    expect(soylenenler()).toHaveLength(1);
  });

  it.each(["Şu anda yapıyor musun?", "Ne yapıyorsun?", "Are you doing it?"])(
    "has '%s' answered beside the work, by who knows how that stands",
    (soz) => {
      const { rerender } = kur();
      act(() => duy({ told: "wants", text: "ödevimi yap" }));
      rerender({ sor: { ...SOR, soru: "ödevimi yap", suruyor: true } });
      SOR.sor.mockClear();
      SOR.isDurumu.mockReturnValue("It writes the answers.");
      act(() => duy({ told: "wants", text: soz }));
      expect(YAN.sor.mock.calls).toEqual([[soz, "It writes the answers."]]);
      expect(SOR.sor).not.toHaveBeenCalled();
      SOR.isDurumu.mockReturnValue(null);
    },
  );

  it("takes the microphone away when told to, and waits for nobody while it is off", () => {
    const { result, rerender } = renderHook(
      ({ ayar }: { ayar: SesliAyari }) =>
        useSesliSohbet({
          kabuk,
          sor: SOR,
          yan: YAN,
          ayar,
          arayuzDili: "tr",
          paylasimdaGizle: true,
          onMikrofonKapat,
          simdi,
        }),
      { initialProps: { ayar: SESLI } },
    );
    act(() => duy({ told: "wants", text: "Mikrofonu kapat." }));
    expect(onMikrofonKapat).toHaveBeenCalledTimes(1);
    expect(soylenenler()).toEqual([KARSILIKLAR.tr.mikrofonKapandi]);
    expect(SOR.sor).not.toHaveBeenCalled();

    act(() => duy({ told: "waits" }));
    expect(result.current.hal).toEqual({ tur: "dinliyor" });
    rerender({ ayar: { ...SESLI, mikrofonKapali: true } });
    expect(result.current.hal).toEqual({ tur: "mikrofon", metin: "Mikrofon kapalı" });
    rerender({ ayar: SESLI });
    expect(result.current.hal).toEqual({ tur: "mikrofon", metin: "Mikrofon açık" });

    // Whoever spoke over Phoenix is not heard to the end, so it does not wait for them.
    act(() => ses({ told: "speaking" }));
    act(() => duy({ told: "over" }));
    rerender({ ayar: { ...SESLI, mikrofonKapali: true } });
    expect(kabuk.sozeDevam).toHaveBeenCalledOnce();
  });

  it("says a long answer sentence by sentence, and none of it twice", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "Paint'i aç, ev çiz" }));
    rerender({ sor: { ...SOR, soru: "Paint'i aç, ev çiz", yolda: true } });
    expect(result.current.hal).toEqual({ tur: "duydu", metin: "Paint'i aç, ev çiz" });
    const surer = { ...SOR, soru: "Paint'i aç, ev çiz", suruyor: true, yaziliyor: true };
    const uzun = `${"Bir varmış bir yokmuş ".repeat(8).trim()}.`;
    rerender({ sor: { ...surer, yanit: `${uzun} Şimdi` } });
    rerender({ sor: { ...surer, yanit: `${uzun} Şimdi çiziyorum. ` } });
    expect(result.current.suruyor).toBe(true);
    rerender({ sor: { ...surer, yanit: `${uzun} Şimdi çiziyorum. Oldu`, yaziliyor: false } });
    rerender({ sor: { ...surer, yanit: `${uzun} Şimdi çiziyorum. Oldu`, suruyor: false } });

    expect(soylenenler()).toEqual([uzun, "Şimdi çiziyorum.", "Oldu"]);
    expect(kabuk.cevabiGoster).not.toHaveBeenCalled();
    expect(result.current.suruyor).toBe(false);
  });

  describe("when somebody speaks over it", () => {
    const UZUN = `${"Bir varmış bir yokmuş ".repeat(8).trim()}.`;
    const konusurken = () => {
      const kurulan = kur();
      act(() => duy({ told: "wants", text: "masal anlat" }));
      kurulan.rerender({ sor: { ...SOR, soru: "masal anlat", yanit: UZUN } });
      act(() => ses({ told: "speaking" }));
      act(() => duy({ told: "over" }));
      return kurulan;
    };

    it("listens, and goes on where it stopped when nobody did", () => {
      const { result } = konusurken();
      expect(result.current.hal.tur).toBe("dinliyor");
      act(() => duy({ told: "nobody" }));
      expect(kabuk.sozeDevam).toHaveBeenCalledOnce();
      expect(kabuk.sus).not.toHaveBeenCalled();
      expect(result.current.hal.tur).toBe("konusuyor");

      // Its own words are nobody's.
      act(() => duy({ told: "over" }));
      act(() => duy({ told: "wants", text: "Bir varmış, bir yokmuş." }));
      expect(kabuk.sozeDevam).toHaveBeenCalledTimes(2);
      expect(SOR.sor).toHaveBeenCalledOnce();
    });

    it("says no more once it is told that nobody needs to hear it", () => {
      const { result } = konusurken();
      act(() => duy({ told: "wants", text: "Tamam, bunları söylemene gerek yok." }));
      expect(kabuk.sus).toHaveBeenCalledOnce();
      act(() => ses({ told: "quiet" }));
      expect(result.current.hal.tur).toBe("yok");
      expect(SOR.sor).toHaveBeenCalledOnce();
      expect(soylenenler()).toEqual([UZUN]);
      expect(emirler()).not.toContain("open");
    });

    it("hands on whatever else is said, and says nothing more of the old answer", () => {
      const { rerender } = konusurken();
      act(() => duy({ told: "wants", text: "Başka bir tane anlat." }));
      expect(kabuk.sus).toHaveBeenCalledOnce();
      expect(SOR.sor.mock.lastCall).toEqual(["Başka bir tane anlat.", false]);
      act(() => ses({ told: "quiet" }));
      rerender({ sor: { ...SOR, soru: "Başka bir tane anlat.", yolda: true } });
      expect(soylenenler()).toEqual([UZUN]);
    });

    it("does the small thing it is told to and goes on with what it was saying", async () => {
      const { result } = konusurken();
      kabuk.hemenYap.mockResolvedValueOnce({ told: "loudness", percent: 30 });
      await act(async () => duy({ told: "wants", text: "Sesi %30 yap." }));
      expect(result.current.hal).toEqual({ tur: "yapildi", metin: "Ses %30" });
      expect(kabuk.sus).not.toHaveBeenCalled();
      expect(kabuk.sozeDevam).toHaveBeenCalledOnce();
      expect(soylenenler()).toEqual([UZUN]);
    });

    it("stops for what it has to say an answer to", async () => {
      konusurken();
      await act(async () => duy({ told: "wants", text: "Saat kaç?" }));
      expect(kabuk.sus).toHaveBeenCalledOnce();
      expect(kabuk.sozeDevam).not.toHaveBeenCalled();
      expect(soylenenler()).toEqual([UZUN, saatSozu(new Date(an), "tr")]);
    });

    it("has had enough of the words, not of the work", () => {
      const { rerender } = kur();
      act(() => duy({ told: "wants", text: "masal anlat" }));
      rerender({ sor: { ...SOR, soru: "masal anlat", yanit: UZUN, suruyor: true } });
      act(() => ses({ told: "speaking" }));
      act(() => duy({ told: "over" }));
      act(() => duy({ told: "wants", text: "Yeter." }));
      expect(kabuk.sus).toHaveBeenCalledOnce();
      expect(SOR.durdur).not.toHaveBeenCalled();
    });

    it("goes on where whoever spoke over its question did not answer it", () => {
      const { rerender } = kur();
      act(() => duy({ told: "wants", text: "gönder" }));
      const izin: SesliIzin = { kimlik: "i-1", is: "program", oge: "Gönder", elle: false };
      rerender({ sor: { ...SOR, soru: "gönder", suruyor: true }, izin });
      act(() => ses({ told: "speaking" }));
      act(() => duy({ told: "over" }));
      act(() => duy({ told: "wants", text: "Geliyorum abi.", nameless: true }));
      expect(onIzin).not.toHaveBeenCalled();
      expect(kabuk.sozeDevam).toHaveBeenCalledOnce();
      expect(kabuk.sus).not.toHaveBeenCalled();
    });

    it("takes a yes before the question is over", () => {
      const { rerender } = kur();
      act(() => duy({ told: "wants", text: "gönder" }));
      const izin: SesliIzin = { kimlik: "i-1", is: "program", oge: "Gönder", elle: false };
      rerender({ sor: { ...SOR, soru: "gönder", suruyor: true }, izin });
      act(() => ses({ told: "speaking" }));
      act(() => duy({ told: "over" }));
      act(() => duy({ told: "wants", text: "Tamam." }));
      expect(onIzin.mock.calls).toEqual([["allow_once"]]);
    });
  });

  it("knows who only wants it to be quiet", () => {
    for (const soz of [
      "Tamam.",
      "Bunları söylemene gerek yok",
      "Teşekkürler, anladım",
      "Bana linki okuma",
      "Kısa kes!",
      "You don't have to read that",
      "Stop talking",
      "Okay, got it",
    ]) {
      expect(susMu(soz), soz).toBe(true);
    }
    for (const soz of ["Şimdi çatıyı boya", "Hayır onu demedim", "What about the other one"]) {
      expect(susMu(soz), soz).toBe(false);
    }
    expect(kendiSozuMu("Paint açık", ["Paint açık ve hazır"])).toBe(false);
  });

  it("shows that it speaks, and is quiet when told", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "anlat" }));
    act(() => ses({ told: "speaking" }));
    expect(result.current.hal.tur).toBe("konusuyor");

    act(() => result.current.sustur());
    expect(kabuk.sus).toHaveBeenCalledOnce();
    rerender({ sor: { ...SOR, soru: "anlat", yanit: "Bir varmış. Bir yokmuş. ", suruyor: true } });
    expect(soylenenler()).toEqual([]);
    act(() => ses({ told: "quiet" }));
    expect(emirler()).toEqual([]);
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
    // The answer needs no name.
    expect(emirler()).toEqual(["open"]);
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
    kabuk.kulagaSoyle.mockClear();
    rerender({ sor: { ...surer, yanit: "Bakayım.\n\nOldu.", suruyor: false } });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    // What comes after that does.
    expect(emirler()).not.toContain("open");
    expect(result.current.hal.tur).toBe("yok");
  });

  it("answers its name at once with words it has ready, then waits for what is wanted", () => {
    const { result } = kur();
    // Learnt while its files were still missing: the ear is ready only once they are there.
    kabuk.hazirla.mockClear();
    act(() => duy({ told: "ready" }));
    const { buyur, cekilir, durdu, aciyorum } = KARSILIKLAR.tr;
    expect(kabuk.hazirla.mock.lastCall).toEqual([
      [...buyur, ...cekilir, durdu, aciyorum, ...hazirTepkiler("tr")],
      "M4",
      "tr",
    ]);

    act(() => duy({ told: "called" }));
    act(() => duy({ told: "waits" }));
    act(() => ses({ told: "speaking" }));
    expect(result.current.hal.tur).toBe("dinliyor");
    act(() => ses({ told: "quiet" }));
    // The ear listens on by itself.
    expect(result.current.hal.tur).toBe("dinliyor");
    expect(emirler()).toEqual([]);
    act(() => duy({ told: "nothing" }));
    expect(result.current.hal.tur).toBe("yok");
    act(() => duy({ told: "waits" }));

    const [ilk, ikinci] = soylenenler();
    expect(buyur).toContain(ilk);
    expect(buyur).toContain(ikinci);
    expect(ilk).not.toBe(ikinci);
    expect(SOR.sor).not.toHaveBeenCalled();
  });

  it("says nothing at its name where the user wants to read", () => {
    const { result } = kur({ ...SESLI, cevap: "yazi" });
    act(() => duy({ told: "ready" }));
    act(() => duy({ told: "waits" }));
    expect(result.current.hal.tur).toBe("dinliyor");
    expect(kabuk.hazirla).not.toHaveBeenCalled();
    expect(kabuk.soyle).not.toHaveBeenCalled();
  });

  it("listens to nobody without the name once it has answered", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "Paint'i aç, ev çiz" }));
    const biten = { ...SOR, soru: "Paint'i aç, ev çiz", yanit: `${"Bir varmış. ".repeat(20)}Son.` };
    rerender({ sor: { ...biten, suruyor: true } });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    rerender({ sor: biten });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    expect(emirler()).toEqual([]);
    expect(result.current.hal.tur).toBe("yok");
  });

  it("listens for the answer to a question it ends with, from its first word on", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "temizle" }));
    rerender({ sor: { ...SOR, soru: "temizle", yanit: "Hepsini sileyim mi?" } });
    expect(emirler()).toEqual(["open"]);
    act(() => ses({ told: "speaking" }));
    expect(result.current.hal.tur).toBe("konusuyor");
    act(() => ses({ told: "quiet" }));
    expect(result.current.hal.tur).toBe("dinliyor");
    act(() => duy({ told: "nothing" }));
    expect(result.current.hal.tur).toBe("yok");
  });

  it("takes a no for the answer where the agent asked something", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "temizle" }));
    rerender({ sor: { ...SOR, soru: "temizle", yanit: "Hepsini sileyim mi?" } });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    act(() => duy({ told: "wants", text: "Hayır." }));
    expect(SOR.sor.mock.lastCall).toEqual(["Hayır.", false]);
  });

  it("asks what is said after the name even where it would end a talk", () => {
    kur();
    act(() => duy({ told: "called" }));
    act(() => duy({ told: "wants", text: "Teşekkürler." }));
    expect(SOR.sor.mock.calls).toEqual([["Teşekkürler.", false]]);
  });

  it("says what it begins with when the answer takes long, and only then", () => {
    vi.useFakeTimers();
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    rerender({ sor: { ...SOR, soru: "dolar nasıl", yanit: "Beş. ", suruyor: true } });
    rerender({ sor: { ...SOR, soru: "dolar nasıl", yanit: "Beş. " } });
    act(() => vi.advanceTimersByTime(5_000));
    expect(soylenenler()).toEqual(["Beş."]);

    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: { ...SOR, soru: "ev çiz", yolda: true } });
    act(() => vi.advanceTimersByTime(5_000));
    expect(soylenenler()).toHaveLength(2);
    expect(tepkiler("ev çiz", "tr")).toContain(soylenenler()[1]);
    vi.useRealTimers();
  });

  it("says of work no more than that it is done, and only then", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "ağaç çiz" }));
    const anlatir = `Ağacı çizdim: ${"yeşil yapraklar, ".repeat(20)}hepsi bu. Kaydetmedim.`;
    const calisir = { ...SOR, soru: "ağaç çiz", isYapti: true };
    rerender({ sor: { ...calisir, suruyor: true, yaziliyor: true, yanit: anlatir } });
    expect(soylenenler()).toEqual([]);
    rerender({ sor: { ...calisir, yanit: anlatir } });
    expect(soylenenler()).toEqual(["Ağacı çizdim."]);
  });

  it("asks for a permission aloud and takes a yes or a no, but nothing else", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "not al" }));
    const surer = { ...SOR, soru: "not al", suruyor: true };
    const izin: SesliIzin = { kimlik: "i-1", is: "dosya", elle: false };
    rerender({ sor: surer, izin });
    expect(soylenenler()).toEqual(["Bir dosyayı değiştirmem gerekiyor. Kabul ediyor musun?"]);
    // Whoever sees the card may answer before a word of it is said.
    expect(emirler()).toEqual(["ask"]);
    expect(result.current.izniDinler).toBe(true);
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    expect(emirler()).toEqual(["ask"]);
    // The card stays on the island.
    expect(result.current.hal.tur).toBe("yok");

    act(() => duy({ told: "wants", text: "Bugün hava güzel" }));
    expect(onIzin).not.toHaveBeenCalled();
    expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.anlamadim);
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    act(() => duy({ told: "wants", text: "Kabul et." }));
    expect(onIzin.mock.calls).toEqual([["allow_once"]]);
    expect(SOR.sor).toHaveBeenCalledOnce();

    kabuk.kulagaSoyle.mockClear();
    rerender({ sor: surer });
    expect(emirler()).toEqual(["forget"]);
  });

  it("takes a yes to all that comes, with or without a wish beside it", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "not al" }));
    const surer = { ...SOR, soru: "not al", suruyor: true };
    rerender({ sor: surer, izin: { kimlik: "i-1", is: "komut", elle: false } });
    act(() => duy({ told: "wants", text: "Hepsini kabul ediyorum, bir daha sorma." }));
    expect(onSormadan.mock.calls).toEqual([[true]]);
    expect(onIzin.mock.calls).toEqual([["allow_once"]]);
    expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.sormam);
    expect(SOR.sor).toHaveBeenCalledOnce();

    // What may not be undone still waits for the hand, and the user is told so.
    rerender({ sor: surer, izin: { kimlik: "i-2", is: "komut", elle: true } });
    act(() => duy({ told: "wants", text: "Tüm komutlara izin ver, raporu da yaz." }));
    expect(onIzin).toHaveBeenCalledOnce();
    expect(soylenenler().at(-1)).toContain(KARSILIKLAR.tr.elinle);
    expect(YAN.sor.mock.lastCall?.[0] ?? SOR.sor.mock.lastCall?.[0]).toContain("raporu da yaz");
  });

  it("takes no answer without the name long after it asked", () => {
    vi.useFakeTimers();
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "not al" }));
    rerender({
      sor: { ...SOR, soru: "not al", suruyor: true },
      izin: { kimlik: "i-1", is: "komut", elle: false },
    });
    expect(emirler()).toEqual(["ask"]);
    act(() => vi.advanceTimersByTime(25_000));
    expect(emirler()).toEqual(["ask", "forget"]);
    act(() => duy({ told: "wants", text: "Evet." }));
    expect(onIzin.mock.calls).toEqual([["allow_once"]]);
    vi.useRealTimers();
  });

  it("stays away once it is sent off, and hears no answer without the name until it is called", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "not al" }));
    const surer = { ...SOR, soru: "not al", suruyor: true };
    rerender({ sor: surer });
    expect(result.current.cekildi).toBe(false);
    act(() => duy({ told: "wants", text: "Beni dinleme, arkadaşımla konuşuyorum." }));
    expect(result.current.cekildi).toBe(true);
    expect(SOR.durdur).not.toHaveBeenCalled();
    kabuk.kulagaSoyle.mockClear();
    rerender({ sor: surer, izin: { kimlik: "i-1", is: "komut", elle: false } });
    expect(emirler()).not.toContain("ask");
    act(() => duy({ told: "called" }));
    expect(result.current.cekildi).toBe(false);
  });

  it("shows what was added to the work for a moment, and not until the agent takes it", () => {
    vi.useFakeTimers();
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: { ...SOR, soru: "Çatısı mavi olsun.", yolda: true, suruyor: true } });
    expect(result.current.hal).toEqual({ tur: "duydu", metin: "Çatısı mavi olsun." });
    act(() => vi.advanceTimersByTime(3_000));
    expect(result.current.hal.tur).toBe("yok");
    vi.useRealTimers();
  });

  it("takes a yes without the name while the card stands, and passes over talk to others", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "gönder" }));
    const izin: SesliIzin = { kimlik: "i-1", is: "program", oge: "Gönder", elle: false };
    rerender({ sor: { ...SOR, soru: "gönder", suruyor: true }, izin });
    expect(soylenenler()).toEqual(["“Gönder”, buna basayım mı?"]);
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));

    for (const text of ["Bugün hava güzel", "Geliyorum abi", "Müziği durdur", "Saat kaç?"]) {
      act(() => duy({ told: "wants", text, nameless: true }));
    }
    expect(soylenenler()).toHaveLength(1);
    expect(kabuk.hemenYap).not.toHaveBeenCalled();
    expect(SOR.sor).toHaveBeenCalledOnce();
    expect(SOR.durdur).not.toHaveBeenCalled();
    expect(result.current.izniDinler).toBe(true);
    act(() => duy({ told: "wants", text: "Evet, bas.", nameless: true }));
    expect(onIzin.mock.calls).toEqual([["allow_once"]]);
  });

  it("does what it is told by name while a card stands", async () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "gönder" }));
    const izin: SesliIzin = { kimlik: "i-1", is: "program", oge: "Gönder", elle: false };
    rerender({ sor: { ...SOR, soru: "gönder", suruyor: true }, izin });
    kabuk.hemenYap.mockResolvedValueOnce({ told: "muted" });
    await act(async () => duy({ told: "wants", text: "Sesi kapat." }));
    expect(kabuk.hemenYap).toHaveBeenCalledOnce();
    expect(onIzin).not.toHaveBeenCalled();
  });

  it("says a no of the card, and only a plain stop of the work", () => {
    const izin: SesliIzin = { kimlik: "i-1", is: "komut", elle: false };
    const surer = { ...SOR, soru: "temizle", suruyor: true };
    for (const text of ["Yapma.", "İptal et.", "Gerek yok.", "Vazgeç."]) {
      onIzin.mockClear();
      const { rerender, unmount } = kur();
      act(() => duy({ told: "wants", text: "temizle" }));
      rerender({ sor: surer, izin });
      act(() => duy({ told: "wants", text }));
      expect(onIzin.mock.calls, text).toEqual([["deny"]]);
      expect(SOR.durdur, text).not.toHaveBeenCalled();
      unmount();
    }
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "temizle" }));
    rerender({ sor: surer, izin });
    act(() => duy({ told: "wants", text: "Dur." }));
    expect(SOR.durdur).toHaveBeenCalledOnce();
  });

  it("gives a yes to the card that stood as it was begun, and to no other", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "gönder" }));
    const surer = { ...SOR, soru: "gönder", suruyor: true };
    const kart = (kimlik: string): SesliIzin => ({ kimlik, is: "komut", elle: false });
    rerender({ sor: surer, izin: kart("i-1") });
    act(() => duy({ told: "called" }));
    rerender({ sor: surer, izin: kart("i-2") });
    act(() => duy({ told: "wants", text: "Evet." }));
    expect(onIzin).not.toHaveBeenCalled();
    act(() => duy({ told: "called" }));
    act(() => duy({ told: "wants", text: "Evet." }));
    expect(onIzin.mock.calls).toEqual([["allow_once"]]);
  });

  it("takes a yes for the question that was just answered by hand, and for no other", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "not al" }));
    const surer = { ...SOR, soru: "not al", suruyor: true };
    rerender({ sor: surer, izin: { kimlik: "i-1", is: "dosya", elle: false } });
    // Pressed while the word was still on its way; another agent waits for a yes as well.
    const sorar = { ...surer, suruyor: false, yanit: "Kaydetmeden kapatayım mı?" };
    rerender({ sor: sorar });
    an += 3_000;
    act(() => duy({ told: "wants", text: "Evet." }));
    expect(SOR.sor).toHaveBeenCalledOnce();

    act(() => duy({ told: "wants", text: "Hayır." }));
    expect(SOR.sor).toHaveBeenCalledTimes(2);
    an += 3_000;
    act(() => duy({ told: "wants", text: "Evet." }));
    expect(SOR.sor).toHaveBeenCalledTimes(3);
  });

  it("leaves what may not be undone to the user's hand", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "sil" }));
    const izin: SesliIzin = { kimlik: "i-1", is: "komut", elle: true };
    rerender({ sor: { ...SOR, soru: "sil", suruyor: true }, izin });
    expect(soylenenler()[0]).toContain(KARSILIKLAR.tr.elinle);
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    expect(emirler()).not.toContain("open");
    act(() => duy({ told: "wants", text: "Kabul et." }));
    expect(onIzin).not.toHaveBeenCalled();
  });

  it("takes one no in what was said for a no", () => {
    for (const evet of [
      "Evet.",
      "Kabul ediyorum",
      "Ben kabul ediyorum",
      "Kabul ediyoruz.",
      "Tamam, kabul ediyorum, yapabilirsin.",
      "Evet evet, tamam, olur, yap bunu lütfen.",
      "Sorun yok",
      "Sorun yok, yap.",
      "Benim için sıkıntı yok, devam et",
      "Niye olmasın?",
      "Aynen",
      "Bana uygun.",
      "Evet, çalıştır.",
      "No problem, go ahead",
      "İzin veriyorum!",
      "Tamam, yap",
      "Yes, allow it",
    ]) {
      expect(izinYaniti(evet), evet).toBe("allow_once");
    }
    for (const hayir of [
      "Kabul etme",
      "Kabul etmiyorum.",
      "Tamam değil, onaylamıyorum",
      "İzin vermiyorum",
      "Evet ama yapma",
      "Onaylama!",
      "Hayır, sorun yok",
      "İzin verme.",
      "Hayır, yapma",
      "Do not allow it",
    ]) {
      expect(izinYaniti(hayir), hayir).toBe("deny");
    }
    for (const baska of [
      "",
      "Ne demek bu?",
      "Geliyorum abi",
      "Müziği durdur",
      "Sorun ne?",
      "Evet, çatıyı da boya",
      "Evet bugün çok güzel bir gün oldu bence",
    ]) {
      expect(izinYaniti(baska), baska).toBeNull();
    }
    expect(izinYaniti("Hayır, onu istemedim ki")).toBe("deny");
    expect(izinYaniti("Hayır abi yarın gelirim", true)).toBeNull();
  });

  it("withdraws at once when it is told to, and the agent hears nothing of it", () => {
    const { result } = kur();
    act(() => duy({ told: "wants", text: "Geri çekil." }));
    const { cekilir } = KARSILIKLAR.tr;
    expect(cekilir).toContain(kabuk.soyle.mock.lastCall?.[0]);
    act(() => ses({ told: "speaking" }));
    expect(result.current.hal.tur).toBe("yok");
    act(() => ses({ told: "quiet" }));

    expect(SOR.sor).not.toHaveBeenCalled();
    expect(kabuk.kulagaSoyle).not.toHaveBeenCalledWith("open");
    expect(result.current.hal.tur).toBe("yok");
  });

  it("withdraws from a talk that goes on, also after a question and without a voice", () => {
    const { result, rerender } = kur({ ...SESLI, cevap: "yazi" });
    act(() => duy({ told: "wants", text: "temizle" }));
    rerender({ sor: { ...SOR, soru: "temizle", yanit: "Hepsini sileyim mi?" } });
    expect(result.current.hal.tur).toBe("dinliyor");
    act(() => duy({ told: "wants", text: "Tamam, geri çekilebilirsin." }));

    expect(SOR.sor).toHaveBeenCalledOnce();
    expect(kabuk.soyle).not.toHaveBeenCalled();
    expect(result.current.hal.tur).toBe("yok");
  });

  it("leaves a question of the agent's to the chat when it is sent away", () => {
    const soru = { question: "Hangi renk?", header: "", multi_select: false, options: [] };
    const sorulan = { request_id: "s-1", questions: [soru] } as unknown as BekleyenSoru;
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: { ...SOR, soru: "ev çiz", suruyor: true, sorulan } });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    kabuk.kulagaSoyle.mockClear();
    act(() => duy({ told: "wants", text: "Boş ver." }));
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));

    expect(SOR.cevapla).not.toHaveBeenCalled();
    expect(kabuk.kulagaSoyle).not.toHaveBeenCalledWith("open");
    expect(result.current.hal.tur).toBe("yok");
  });

  it("says nothing more of an answer it was sent away from", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "anlat" }));
    act(() => duy({ told: "wants", text: "Phoenix, kapan" }));
    kabuk.soyle.mockClear();
    rerender({ sor: { ...SOR, soru: "anlat", yanit: "Uzun bir cevap." } });
    expect(kabuk.soyle).not.toHaveBeenCalled();
  });

  const calisirken = { ...SOR, soru: "ev çiz", suruyor: true };

  it("waits for no more once what was said so far is a whole wish", () => {
    const { result, rerender } = kur();
    const kadar = (text: string) => {
      kabuk.kulagaSoyle.mockClear();
      act(() => duy({ told: "so_far", text }));
      return emirler();
    };
    expect(kadar("Sesi kıs.")).toEqual(["take"]);
    expect(kadar("Saat kaç?")).toEqual(["take"]);
    // More may follow these.
    expect(kadar("Paint'i aç.")).toEqual([]);
    expect(kadar("Bana bir")).toEqual([]);
    expect(kadar("Dur.")).toEqual([]);
    expect(SOR.sor).not.toHaveBeenCalled();
    expect(kabuk.hemenYap).not.toHaveBeenCalled();
    expect(result.current.hal.tur).toBe("yok");

    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: { ...SOR, soru: "ev çiz", suruyor: true } });
    expect(kadar("Dur.")).toEqual(["take"]);
  });

  describe("with something asked beside the work", () => {
    const IS = { ...SOR, soru: "Market sistemi kodla.", suruyor: true };
    const HAVA = { tur: "cevap", soru: "Dolar nasıl?", metin: "Güneşli." } as const;
    const calisirken = () => {
      const kanca = kur();
      act(() => duy({ told: "wants", text: "Market sistemi kodla." }));
      kanca.rerender({ sor: IS });
      act(() => duy({ told: "wants", text: "Dolar nasıl?" }));
      SOR.sor.mockClear();
      return kanca;
    };

    it("shows that it was heard, and is quiet about the work at 'enough'", () => {
      const { result, rerender } = calisirken();
      expect(YAN.sor.mock.calls).toEqual([["Dolar nasıl?"]]);
      rerender({ sor: IS, yan: { ...YAN, yolda: "Dolar nasıl?" } });
      expect(result.current.hal).toEqual({ tur: "duydu", metin: "Dolar nasıl?" });

      rerender({ sor: IS, yan: { ...YAN, sonuclar: [HAVA] } });
      expect(soylenenler()).toEqual(["Güneşli."]);
      act(() => ses({ told: "speaking" }));
      act(() => duy({ told: "over" }));
      act(() => duy({ told: "wants", text: "Yeter." }));
      expect(kabuk.sus).toHaveBeenCalledOnce();
      expect(SOR.durdur).not.toHaveBeenCalled();
    });

    it("takes what follows its question as the answer to it, and thanks for nothing more", () => {
      const { rerender } = calisirken();
      const sorusu = { ...HAVA, metin: "Hangi şehir?" };
      rerender({ sor: IS, yan: { ...YAN, sonuclar: [sorusu] } });
      act(() => duy({ told: "wants", text: "Ankara." }));
      expect(YAN.sor.mock.lastCall).toEqual(["Ankara."]);

      rerender({ sor: IS, yan: { ...YAN, sonuclar: [sorusu, HAVA] } });
      expect(soylenenler()).toEqual(["Hangi şehir?", "Güneşli."]);
      act(() => duy({ told: "wants", text: "Teşekkürler." }));
      expect(YAN.sor).toHaveBeenCalledTimes(2);
      expect(SOR.sor).not.toHaveBeenCalled();
    });

    it("goes on with whom the user heard last once the work is done", () => {
      const { rerender } = calisirken();
      const bitti = { ...IS, suruyor: false, yanit: "Hazır." };
      rerender({ sor: bitti, yan: { ...YAN, suruyor: true } });
      rerender({ sor: bitti, yan: { ...YAN, sonuclar: [HAVA] } });
      expect(soylenenler()).toEqual(["Hazır.", "Güneşli."]);
      act(() => duy({ told: "wants", text: "Yarın nasıl olacak?" }));
      expect(YAN.sor.mock.lastCall).toEqual(["Yarın nasıl olacak?"]);
      expect(SOR.sor).not.toHaveBeenCalled();
    });

    it("says nothing of it once it was sent away", () => {
      const { rerender } = calisirken();
      act(() => duy({ told: "wants", text: "Geri çekil." }));
      kabuk.soyle.mockClear();
      rerender({ sor: IS, yan: { ...YAN, sonuclar: [HAVA] } });
      expect(kabuk.soyle).not.toHaveBeenCalled();
    });

    it("shows the answer to who reads", () => {
      const { rerender } = kur({ ...SESLI, cevap: "yazi" });
      rerender({ sor: IS, yan: { ...YAN, sonuclar: [HAVA] } });
      expect(kabuk.cevabiGoster).toHaveBeenCalledWith(
        { question: "Dolar nasıl?", text: "Güneşli.", is_whole: true, asks: false },
        true,
      );
    });
  });

  it.each([
    ["Çatısı kırmızı olsun.", true],
    ["Bir de sepet ekle.", true],
    ["Hayır, daha büyük.", true],
    ["Bunu maviye boya.", true],
    ["Kırmızı.", true],
    ["Ne durumda?", false],
    ["Bitti mi?", false],
    ["Dolar yerine lira kullan.", true],
    ["Testleri de yaz, unutma.", true],
    ["Make it blue.", true],
    ["How far are you?", false],
    ["Son güncel haberler ne?", false],
    ["Dolar nasıl?", false],
    ["Bir de hava durumuna bak.", false],
    ["Bana bir fıkra anlat.", false],
    ["What's the weather like?", false],
  ])("tells whether %j plainly is about the work", (soz, onunMu) => {
    expect(iseEkMi(soz)).toBe(onunMu);
  });

  it("asks the ear for nothing while it works, and stops at once when told", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: calisirken });
    // Whatever is said without the name is for somebody else.
    expect(emirler()).toEqual([]);
    expect(result.current.hal.tur).toBe("yok");

    act(() => duy({ told: "wants", text: "Dur, dur!" }));
    expect(SOR.durdur).toHaveBeenCalledOnce();
    expect(SOR.sor).toHaveBeenCalledOnce();
    expect(soylenenler()).toEqual([KARSILIKLAR.tr.durdu]);
    rerender({ sor: { ...SOR, soru: "ev çiz", yanit: "Yarım kalan söz." } });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    expect(emirler()).toEqual([]);
    expect(soylenenler()).toHaveLength(1);
  });

  it("hands on what is said to it meanwhile, and does not say that it is at it", () => {
    vi.useFakeTimers();
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: calisirken });
    kabuk.soyle.mockClear();
    act(() => duy({ told: "wants", text: "Çatısı kırmızı olsun." }));
    expect(SOR.sor.mock.lastCall).toEqual(["Çatısı kırmızı olsun.", false]);
    act(() => vi.advanceTimersByTime(3_000));
    expect(soylenenler()).toEqual([]);
    vi.useRealTimers();
  });

  it("takes a no and a stop for what only the hand allows, but no yes", () => {
    const izin: SesliIzin = { kimlik: "i-1", is: "program", elle: true };
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: calisirken });
    rerender({ sor: calisirken, izin });
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    // It asks nothing: the hand answers.
    expect(emirler()).toEqual([]);
    act(() => duy({ told: "wants", text: "Kabul et." }));
    expect(onIzin).not.toHaveBeenCalled();
    expect(soylenenler().at(-1)).toBe(KARSILIKLAR.tr.elinle);
    act(() => duy({ told: "wants", text: "Reddet." }));
    expect(onIzin.mock.calls).toEqual([["deny"]]);
    expect(SOR.sor).toHaveBeenCalledOnce();

    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    rerender({ sor: calisirken });
    rerender({ sor: calisirken, izin: { ...izin, elle: false } });
    act(() => duy({ told: "wants", text: "Dur." }));
    expect(SOR.durdur).toHaveBeenCalledOnce();
    expect(onIzin).toHaveBeenCalledOnce();
  });

  it("withdraws at a stop when there is nothing to stop, but not where it answers a question", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "Dur." }));
    expect(SOR.durdur).not.toHaveBeenCalled();
    expect(SOR.sor).not.toHaveBeenCalled();
    expect(KARSILIKLAR.tr.cekilir).toContain(soylenenler().at(-1));

    act(() => duy({ told: "wants", text: "temizle" }));
    rerender({ sor: { ...SOR, soru: "temizle", yanit: "Hepsini sileyim mi?" } });
    act(() => duy({ told: "wants", text: "Yapma." }));
    expect(SOR.sor.mock.lastCall).toEqual(["Yapma.", false]);
  });

  it("goes when the agent understood that it was sent away", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "Sana iyi istirahatler" }));
    rerender({ sor: { ...SOR, soru: "Sana iyi istirahatler", yanit: "Görüşürüz." } });
    expect(soylenenler()).toEqual(["Görüşürüz."]);
    act(() => ses({ told: "speaking" }));
    act(() => ses({ told: "quiet" }));
    expect(emirler()).not.toContain("open");
    expect(result.current.hal.tur).toBe("yok");
  });

  it("knows what stops the work from what only changes it", () => {
    for (const dur of [
      "Dur.",
      "Durun.",
      "Tamam dur artık",
      "İptal et!",
      "Vazgeçtim.",
      "Stop it.",
    ]) {
      expect(durMu(dur), dur).toBe(true);
    }
    // "Close" is said of a window, or sends Phoenix away; the work goes on.
    for (const istek of [
      "Müziği durdur",
      "Kapıyı da çiz",
      "Pencereyi kapat",
      "Durum ne?",
      "Kapat",
      "Close it",
    ]) {
      expect(durMu(istek), istek).toBe(false);
    }
  });

  it("knows when the microphone itself is to go off", () => {
    for (const kapat of ["Mikrofonu kapat.", "Mikrofon kısmını kapat.", "Mute the microphone"]) {
      expect(mikrofonKapatMi(kapat), kapat).toBe(true);
    }
    expect(mikrofonKapatMi("Discord'da mikrofonu kapatan düğmeyi bul")).toBe(false);
  });

  it("knows when it is sent away, and what only sounds like it", () => {
    for (const git of [
      "Geri çekil.",
      "Geri çekilebilirsin",
      "Tamam, kapan artık.",
      "Kapat kendini",
      "Kapat.",
      "Hemen kapan!",
      "Git başımdan",
      "Tamam, sonra konuşuruz.",
      "Beni rahat bırak",
      "Bu kadar yeter, teşekkürler",
      "Artık dinleme",
      "Leave me alone",
      "Close yourself, please",
      "Okay, that's enough",
      "Not now.",
      "I'm done.",
      "It's enough.",
      "Shut down",
      "See you later",
      "Sen gidebilirsin.",
      "Görüşürüz Phoenix!",
      "Dinlemeyi bırak",
      "Boş ver.",
      "İyi geceler",
      "Go away",
      "Okay, that's all, goodbye.",
      "Stop listening.",
      "Sen işine devam et, beni dinleme, arkadaşımla konuşuyorum.",
      "Bu sırada benim sesimi algılama arkadaşımla konuşacağım.",
    ]) {
      expect(cekilMi(git), git).toBe(true);
    }
    for (const istek of [
      "Chrome'u kapat",
      "Paint'i kapat ve git",
      "Çekilme",
      "Close the browser",
      "Git durumuna bak",
      "Tamam",
      "Dosyaları geri al",
      "Görüşürüz yaz Ali'ye",
      "Go to the folder",
    ]) {
      expect(cekilMi(istek), istek).toBe(false);
    }
  });

  it("knows the words that only end a talk", () => {
    for (const son of ["Tamam.", "Teşekkür ederim!", "No, thanks", "Hayır, teşekkürler."]) {
      expect(sonSozMu(son), son).toBe(true);
    }
    for (const istek of ["Tamam, şimdi sil", "Yok et", ""]) {
      expect(sonSozMu(istek), istek).toBe(false);
    }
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
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    rerender({ sor: { ...SOR, soru: "dolar nasıl", yanit: "Saat", suruyor: true } });
    rerender({ sor: { ...SOR, soru: "dolar nasıl", yanit: "Saat beş.", suruyor: false } });

    expect(kabuk.soyle).not.toHaveBeenCalled();
    expect(kabuk.cevabiGoster.mock.calls).toEqual([
      [{ question: "dolar nasıl", text: "Saat", is_whole: false, asks: false }, true],
      [{ question: "dolar nasıl", text: "Saat beş.", is_whole: true, asks: false }, true],
    ]);
  });

  it("writes it too where the voice cannot speak", async () => {
    kabuk.soyle.mockResolvedValue(false);
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    await act(async () =>
      rerender({ sor: { ...SOR, soru: "dolar nasıl", yanit: "Saat beş.", suruyor: false } }),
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
    act(() => duy({ told: "wants", text: "dolar nasıl" }));
    rerender({ sor: { ...SOR, sorun: "baslamadi" } });
    expect(result.current.hal).toEqual({ tur: "gitmedi", neden: "baslamadi" });
    act(() => vi.advanceTimersByTime(8_000));
    expect(result.current.hal.tur).toBe("yok");
    vi.useRealTimers();
  });

  it("does itself what needs no agent, and says so", async () => {
    vi.useFakeTimers();
    const { result } = kur();
    kabuk.hemenYap.mockResolvedValueOnce({ told: "loudness", percent: 40 });
    await act(async () => duy({ told: "wants", text: "Sesi %40 yap." }));
    expect(kabuk.hemenYap.mock.calls).toEqual([[{ do: "loudness", percent: 40 }]]);
    expect(result.current.hal).toEqual({ tur: "yapildi", metin: "Ses %40" });
    expect(soylenenler()).toEqual(["Ses yüzde kırk."]);
    expect(SOR.sor).not.toHaveBeenCalled();
    // It stands there while it is said, however long that takes, and then goes.
    act(() => ses({ told: "speaking" }));
    act(() => vi.advanceTimersByTime(4_000));
    an += 4_000;
    expect(result.current.hal.tur).toBe("yapildi");
    act(() => ses({ told: "quiet" }));
    act(() => vi.advanceTimersByTime(0));
    expect(result.current.hal).toEqual({ tur: "yok" });

    kabuk.hemenYap.mockResolvedValueOnce({ told: "muted" });
    await act(async () => duy({ told: "wants", text: "Sesi kapat." }));
    act(() => vi.advanceTimersByTime(2_900));
    expect(result.current.hal.tur).toBe("yapildi");
    act(() => vi.advanceTimersByTime(100));
    expect(result.current.hal).toEqual({ tur: "yok" });
    expect(emirler()).toEqual([]);
    vi.useRealTimers();
  });

  it("tells the weather itself, asks for the place once, and goes on with it", async () => {
    an = new Date(2026, 11, 25, 22, 30).getTime();
    localStorage.clear();
    const { result } = kur();
    const de = (text: string) => act(async () => duy({ told: "wants", text }));
    await de("Yarın hava nasıl?");
    expect(soylenenler()).toEqual(["Hangi şehir için?"]);
    expect(kabuk.hemenYap).not.toHaveBeenCalled();

    const hava = { told: "weather", place: "Ankara", now: null, low: 4, high: 11 } as const;
    kabuk.hemenYap.mockResolvedValue({ ...hava, code: 0, rain: 0 });
    await de("Ankara.");
    const istek = { do: "weather", place: "Ankara", language: "tr" };
    expect(kabuk.hemenYap.mock.lastCall).toEqual([{ ...istek, date: "2026-12-26" }]);
    expect(soylenenler().at(-1)).toBe("Ankara'da yarın dört ile on bir derece arası, açık.");
    const metin = "Ankara'da yarın 4 ile 11 derece arası, açık.";
    expect(result.current.hal).toEqual({ tur: "yapildi", metin });

    await de("Peki öbür gün?");
    expect(kabuk.hemenYap.mock.lastCall).toEqual([{ ...istek, date: "2026-12-27" }]);
    // The place is known from now on.
    await de("Saat kaç?");
    await de("Hava nasıl?");
    expect(kabuk.hemenYap.mock.lastCall).toEqual([{ ...istek, date: null }]);
    expect(SOR.sor).not.toHaveBeenCalled();
    kabuk.hemenYap.mockResolvedValue({ told: "unknown" });
  });

  it("stops the work for what is wished instead, and for nothing else", () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "bir araba çiz" }));
    rerender({ sor: { ...SOR, soru: "bir araba çiz", suruyor: true } });
    act(() => duy({ told: "wants", text: "Dur, kırmızı bir ev çiz." }));
    expect(SOR.durdur).toHaveBeenCalledOnce();
    expect(SOR.sor.mock.lastCall).toEqual(["kırmızı bir ev çiz.", false]);
    act(() => duy({ told: "wants", text: "Dur işareti çizmeyi unutma." }));
    expect(SOR.durdur).toHaveBeenCalledOnce();
    expect(durVeSonra("Stop, make it blue")).toBe("make it blue");
    expect(durVeSonra("Dur yapma")).toBeNull();
    expect(durVeSonra("Durum ne?")).toBeNull();
  });

  describe("while its keys are held", () => {
    const KAPALI = { ...SESLI, acik: false };
    const bas = async (ayar: SesliAyari) => {
      const kurulan = kur(ayar);
      let basladi = false;
      await act(async () => {
        basladi = await kurulan.result.current.basiliyken(true);
      });
      return { ...kurulan, basladi };
    };
    const birak = (result: { current: ReturnType<typeof useSesliSohbet> }) =>
      act(async () => {
        await result.current.basiliyken(false);
      });

    it.each([
      ["listened for", SESLI],
      ["not listened for", KAPALI],
    ])("takes what is said without the name, which is %s", async (_ad, ayar) => {
      const { result, basladi, rerender } = await bas(ayar);
      expect(basladi).toBe(true);
      expect(kabuk.dikteBaslat.mock.lastCall?.[0]).toBe("tr");
      expect(result.current.hal.tur).toBe("yok");
      act(() => yaz({ told: "writes" }));
      expect(result.current.hal.tur).toBe("dinliyor");
      act(() => yaz({ told: "written", text: "Bana bir" }));
      act(() => yaz({ told: "written", text: "masal anlat." }));
      expect(SOR.sor).not.toHaveBeenCalled();
      await birak(result);
      expect(kabuk.dikteBitir).toHaveBeenCalledOnce();
      act(() => yaz({ told: "wrote" }));
      expect(SOR.sor.mock.calls).toEqual([["Bana bir masal anlat.", false]]);
      expect(result.current.hal.tur).toBe("yok");

      // Nobody is waited for afterwards whose microphone is off.
      rerender({ sor: { ...SOR, soru: "Bana bir masal anlat.", yanit: "Bir varmış." } });
      act(() => ses({ told: "speaking" }));
      act(() => ses({ told: "quiet" }));
      expect(result.current.hal.tur).toBe("yok");
      expect(emirler()).toEqual([]);
    });

    it("asks nobody anything where nothing was said", async () => {
      const { result } = await bas(KAPALI);
      act(() => yaz({ told: "writes" }));
      await birak(result);
      act(() => yaz({ told: "wrote" }));
      expect(result.current.hal.tur).toBe("yok");
      expect(SOR.sor).not.toHaveBeenCalled();
    });

    it("is quiet itself, and takes a yes", async () => {
      const izin: SesliIzin = { kimlik: "i-1", is: "program", oge: "Gönder", elle: false };
      const { result, rerender } = await bas(KAPALI);
      act(() => yaz({ told: "writes" }));
      act(() => yaz({ told: "written", text: "gönder" }));
      act(() => yaz({ told: "wrote" }));
      rerender({ sor: { ...SOR, soru: "gönder", suruyor: true }, izin });
      kabuk.sus.mockClear();
      await act(async () => {
        await result.current.basiliyken(true);
      });
      expect(kabuk.sus).toHaveBeenCalledOnce();
      act(() => yaz({ told: "written", text: "Evet." }));
      act(() => yaz({ told: "wrote" }));
      expect(onIzin.mock.calls).toEqual([["allow_once"]]);
    });

    it("says where nothing can be heard", async () => {
      kabuk.dikteBaslat.mockResolvedValueOnce("no_files");
      expect((await bas(KAPALI)).basladi).toBe(false);
      vi.spyOn(console, "error").mockImplementationOnce(() => {});
      kabuk.dikteBaslat.mockRejectedValueOnce(new Error("gone"));
      expect((await bas(KAPALI)).basladi).toBe(false);
    });

    it("listens no more where the microphone is gone", async () => {
      const { result } = await bas(KAPALI);
      act(() => yaz({ told: "writes" }));
      act(() => yaz({ told: "deaf", why: "no_microphone" }));
      expect(result.current.hal.tur).toBe("yok");
    });
  });

  it("reminds the user itself, and leaves it on the screen", async () => {
    vi.useFakeTimers();
    localStorage.clear();
    an = new Date(2026, 11, 25, 16, 20).getTime();
    const { result } = kur();
    const de = (text: string) => act(async () => duy({ told: "wants", text }));
    await de("Bana fırını kapatmayı hatırlat.");
    expect(soylenenler()).toEqual(["Ne zaman hatırlatayım?"]);
    await de("On dakika sonra.");
    expect(soylenenler().at(-1)).toBe("Tamam, hatırlatacağım. Saat on altı otuz.");
    const metin = "Tamam, hatırlatacağım. Saat 16:30.";
    expect(result.current.hal).toEqual({ tur: "yapildi", metin });
    await de("Hangi hatırlatıcılar var?");
    expect(soylenenler().at(-1)).toBe("Bir hatırlatıcı var. Saat on altı otuz.");

    an += 600_000;
    await act(async () => vi.advanceTimersByTime(600_000));
    const soz = "Fırını kapatmayı hatırlatmamı istemiştin.";
    expect(soylenenler().at(-1)).toBe(soz);
    const cevap = { question: "Phoenix", text: soz, is_whole: true, asks: true };
    expect(kabuk.cevabiGoster.mock.calls).toEqual([[cevap, true]]);
    await de("Hatırlatıcıyı iptal et.");
    expect(soylenenler().at(-1)).toBe("Kurulu hatırlatıcı yok.");
    expect(SOR.sor).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("takes a time for an answer only soon after it asked, and only that", async () => {
    localStorage.clear();
    kur();
    const de = (text: string) => act(async () => duy({ told: "wants", text }));
    await de("Fırını kapatmayı hatırlat.");
    await de("Bana fıkra anlat.");
    expect(SOR.sor.mock.lastCall).toEqual(["Bana fıkra anlat.", false]);
    await de("Fırını kapatmayı hatırlat.");
    an += 31_000;
    await de("On dakika sonra.");
    expect(SOR.sor.mock.lastCall).toEqual(["On dakika sonra.", false]);
  });

  it("only shows a reminder where the voice is switched off", async () => {
    vi.useFakeTimers();
    localStorage.clear();
    an = new Date(2026, 11, 25, 16, 20).getTime();
    localStorage.setItem("phoenix.sesli.hatirlatmalar", JSON.stringify([{ ne: null, anMs: an }]));
    kur({ ...SESLI, acik: false });
    await act(async () => vi.advanceTimersByTime(0));
    expect(kabuk.cevabiGoster).toHaveBeenCalledOnce();
    expect(soylenenler()).toEqual([]);
    vi.useRealTimers();
  });

  it("only shows a reminder whose time went by while Phoenix was closed", async () => {
    vi.useFakeTimers();
    an = new Date(2026, 11, 25, 16, 20).getTime();
    const once = { ne: "fırını kapatmamı", anMs: an - 2 * 86_400_000 };
    localStorage.setItem("phoenix.sesli.hatirlatmalar", JSON.stringify([once]));
    kur();
    await act(async () => vi.advanceTimersByTime(0));
    expect(kabuk.cevabiGoster).toHaveBeenCalledOnce();
    expect(soylenenler()).toEqual([]);
    vi.useRealTimers();
  });

  it("leaves the weather to the agent where nobody else knows it, and what is no more of it", async () => {
    an = new Date(2026, 11, 25, 22, 30).getTime();
    localStorage.setItem("phoenix.sesli.sehir", "Ankara");
    kur();
    const de = (text: string) => act(async () => duy({ told: "wants", text }));
    await de("Yokistan'da hava nasıl?");
    expect(SOR.sor.mock.lastCall).toEqual(["Yokistan'da hava nasıl?", false]);
    expect(localStorage.getItem("phoenix.sesli.sehir")).toBe("Ankara");
    kabuk.hemenYap.mockRejectedValueOnce(new Error("no network"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    await de("Hava nasıl?");
    expect(SOR.sor.mock.lastCall).toEqual(["Hava nasıl?", false]);
    kabuk.hemenYap.mockClear();
    await de("26 Ocak'ta hava nasıl?");
    expect(SOR.sor.mock.lastCall).toEqual(["26 Ocak'ta hava nasıl?", false]);
    // Long after the weather that is no question about it.
    const bugun = { degrees: 3, code: 0 };
    const hava = { told: "weather", place: "Ankara", now: bugun, low: 1, high: 5 } as const;
    kabuk.hemenYap.mockResolvedValueOnce({ ...hava, code: 0, rain: 0 });
    await de("Hava nasıl?");
    an += 61_000;
    await de("Peki yarın?");
    expect(kabuk.hemenYap).toHaveBeenCalledOnce();
  });

  it("tells the time in words, and shows it in the window's language", async () => {
    an = new Date(2026, 11, 25, 9, 41).getTime();
    const { result } = kur();
    await act(async () => duy({ told: "wants", text: "Saat kaç?" }));
    expect(soylenenler()).toEqual(["Saat dokuz kırk bir."]);
    expect(result.current.hal).toEqual({ tur: "yapildi", metin: "09:41" });
    await act(async () => duy({ told: "wants", text: "Bugün günlerden ne?" }));
    expect(soylenenler()[1]).toBe("Bugün yirmi beş Aralık, Cuma.");
    expect(result.current.hal).toEqual({ tur: "yapildi", metin: "25 Aralık 2026 Cuma" });
    expect(kabuk.hemenYap).not.toHaveBeenCalled();
    expect(SOR.sor).not.toHaveBeenCalled();
  });

  it("says nothing over the music and into a muted loudspeaker", async () => {
    const { result } = kur();
    for (const [text, sonuc, metin] of [
      ["Müziği durdur.", { told: "done" }, "Müzik durdu"],
      ["Sonraki şarkı.", { told: "done" }, "Sonraki parça"],
      ["Sesi kapat.", { told: "muted" }, "Ses kapalı"],
    ] as const) {
      kabuk.hemenYap.mockResolvedValueOnce(sonuc);
      await act(async () => duy({ told: "wants", text }));
      expect(result.current.hal).toEqual({ tur: "yapildi", metin });
    }
    expect(soylenenler()).toEqual([]);
    expect(emirler()).toEqual([]);
    kabuk.hemenYap.mockResolvedValueOnce({ told: "nothing_plays" });
    await act(async () => duy({ told: "wants", text: "Müziği durdur." }));
    expect(soylenenler()).toEqual(["Şu an çalan bir şey yok."]);
    act(() => duy({ told: "called" }));
    expect(result.current.hal).toEqual({ tur: "dinliyor" });
  });

  it("opens a program, and asks the agent where there is none or it did not work", async () => {
    const { result } = kur();
    kabuk.hemenYap.mockResolvedValueOnce({ told: "opened", name: "Paint" });
    await act(async () => duy({ told: "wants", text: "Paint'i aç." }));
    expect(result.current.hal).toEqual({ tur: "yapildi", metin: "Paint açılıyor" });
    expect(soylenenler()).toEqual(["Açıyorum."]);
    expect(SOR.sor).not.toHaveBeenCalled();

    await act(async () => duy({ told: "wants", text: "Ödev dosyasını aç." }));
    kabuk.hemenYap.mockResolvedValueOnce({ told: "nothing_plays" });
    await act(async () => duy({ told: "wants", text: "Müzik aç." }));
    const hata = vi.spyOn(console, "error").mockImplementation(() => {});
    kabuk.hemenYap.mockRejectedValueOnce(new Error("no loudspeaker"));
    await act(async () => duy({ told: "wants", text: "Sesi kıs." }));
    hata.mockRestore();
    expect(SOR.sor.mock.calls.map(([metin]) => metin)).toEqual([
      "Ödev dosyasını aç.",
      "Müzik aç.",
      "Sesi kıs.",
    ]);
  });

  it("does it while the agent works, and takes nothing from an answer the agent waits for", async () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "ev çiz" }));
    rerender({ sor: { ...SOR, soru: "ev çiz", suruyor: true } });
    kabuk.kulagaSoyle.mockClear();
    kabuk.hemenYap.mockResolvedValueOnce({ told: "muted" });
    await act(async () => duy({ told: "wants", text: "Sesi kapat." }));
    expect(emirler()).toEqual([]);
    expect(SOR.sor).toHaveBeenCalledOnce();

    rerender({ sor: { ...SOR, soru: "ev çiz", yanit: "Hangi programı açayım?" } });
    kabuk.hemenYap.mockClear();
    await act(async () => duy({ told: "wants", text: "Paint'i aç." }));
    expect(kabuk.hemenYap).not.toHaveBeenCalled();
    expect(SOR.sor).toHaveBeenLastCalledWith("Paint'i aç.", false);
  });

  it("does several wishes that were said in one breath, one after the other", async () => {
    const { result } = kur();
    kabuk.hemenYap.mockResolvedValueOnce({ told: "loudness", percent: 20 });
    kabuk.hemenYap.mockResolvedValueOnce({ told: "done" });
    await act(async () => duy({ told: "wants", text: "Sesi %20 yap. Müziği durdur." }));
    expect(kabuk.hemenYap.mock.calls.map(([istek]) => istek.do)).toEqual(["loudness", "pause"]);
    expect(result.current.hal).toEqual({ tur: "yapildi", metin: "Müzik durdu" });
    expect(SOR.sor).not.toHaveBeenCalled();

    // One that is for the agent takes the others along.
    await act(async () => duy({ told: "wants", text: "Sesi kıs. Sonra ev çiz." }));
    expect(kabuk.hemenYap).toHaveBeenCalledTimes(2);
    expect(SOR.sor.mock.lastCall?.[0]).toBe("Sesi kıs. Sonra ev çiz.");
  });

  it("says what it waits for when the user goes on while a card waits for their hand", async () => {
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "geçici dosyaları temizle" }));
    const surer = { ...SOR, soru: "geçici dosyaları temizle", suruyor: true };
    const izin: SesliIzin = { kimlik: "i-1", is: "komut", elle: true };
    rerender({ sor: surer, izin });
    kabuk.soyle.mockClear();
    await act(async () => duy({ told: "wants", text: "Bir de ağaç çiz." }));
    expect(SOR.sor.mock.lastCall?.[0]).toBe("Bir de ağaç çiz.");
    expect(soylenenler()).toEqual([KARSILIKLAR.tr.elinle]);
  });

  it("does not ask again what is wanted from whoever said it while it still answered", () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "waits" }));
    expect(soylenenler()).toHaveLength(1);
    act(() => ses({ told: "speaking" }));
    act(() => duy({ told: "over" }));
    act(() => duy({ told: "wants", text: "Ev çiz." }));
    rerender({ sor: { ...SOR, soru: "Ev çiz.", suruyor: true } });
    act(() => ses({ told: "quiet" }));
    expect(emirler()).not.toContain("open");
    expect(result.current.hal.tur).toBe("yok");
  });

  it("takes its own words out of what was heard over them", () => {
    kur();
    const [buyur] = KARSILIKLAR.tr.buyur;
    act(() => duy({ told: "waits" }));
    const kendi = soylenenler()[0] ?? "";
    expect(KARSILIKLAR.tr.buyur).toContain(kendi);
    expect(buyur).toBeDefined();
    act(() => ses({ told: "speaking" }));
    act(() => duy({ told: "over" }));
    act(() => duy({ told: "wants", text: `${kendi} Ev çiz.` }));
    expect(SOR.sor.mock.lastCall?.[0]).toBe("Ev çiz.");
  });

  it("knows its own words also from the sentence before the last", async () => {
    kur();
    kabuk.hemenYap.mockResolvedValueOnce({ told: "nothing_plays" });
    kabuk.hemenYap.mockResolvedValueOnce({ told: "loudness", percent: 56 });
    await act(async () => duy({ told: "wants", text: "Müziği durdur. Sesi %56 yap." }));
    expect(soylenenler()).toEqual(["Şu an çalan bir şey yok.", "Ses yüzde elli altı."]);
    act(() => ses({ told: "speaking" }));
    act(() => duy({ told: "over" }));
    act(() => duy({ told: "wants", text: "Şu an çalan bir şey yok." }));
    expect(kabuk.sozeDevam).toHaveBeenCalledOnce();
    expect(SOR.sor).not.toHaveBeenCalled();
  });

  it("shows what it did also while a card waits", async () => {
    const { result, rerender } = kur();
    act(() => duy({ told: "wants", text: "geçici dosyaları temizle" }));
    const surer = { ...SOR, soru: "geçici dosyaları temizle", suruyor: true };
    rerender({ sor: surer, izin: { kimlik: "i-1", is: "komut", elle: true } as SesliIzin });
    kabuk.hemenYap.mockResolvedValueOnce({ told: "loudness", percent: 30 });
    await act(async () => duy({ told: "wants", text: "Sesi %30 yap." }));
    expect(result.current.hal).toEqual({ tur: "yapildi", metin: "Ses %30" });
  });

  it("only writes what it did where answers are written", async () => {
    const { result } = kur({ ...SESLI, cevap: "yazi" });
    await act(async () => duy({ told: "wants", text: "Saat kaç?" }));
    expect(soylenenler()).toEqual([]);
    expect(result.current.hal.tur).toBe("yapildi");
    expect(emirler()).toEqual([]);
  });

  it("says nothing of looking or doing where the user asked for neither", () => {
    vi.useFakeTimers();
    const { rerender } = kur();
    act(() => duy({ told: "wants", text: "Çok yoruldum bugün." }));
    rerender({ sor: { ...SOR, soru: "Çok yoruldum bugün.", yolda: true } });
    act(() => vi.advanceTimersByTime(5_000));
    expect(soylenenler()).toEqual([]);
    vi.useRealTimers();
  });

  it("shows no more that it listens once the ear says that it does not", () => {
    const { result } = kur();
    act(() => duy({ told: "called" }));
    expect(result.current.hal.tur).toBe("dinliyor");
    act(() => duy({ told: "idle" }));
    expect(result.current.hal.tur).toBe("yok");
    expect(kabuk.sozeDevam).not.toHaveBeenCalled();

    act(() => ses({ told: "speaking" }));
    act(() => duy({ told: "over" }));
    act(() => duy({ told: "idle" }));
    expect(result.current.hal.tur).toBe("konusuyor");
    expect(kabuk.sozeDevam).toHaveBeenCalledOnce();
  });

  it("has the ear wait for no answer once it was sent away", () => {
    const { rerender } = kur({ ...SESLI, cevap: "yazi" });
    act(() => duy({ told: "wants", text: "temizle" }));
    rerender({ sor: { ...SOR, soru: "temizle", yanit: "Hepsini sileyim mi?" } });
    act(() => duy({ told: "called" }));
    act(() => duy({ told: "wants", text: "Geri çekil." }));
    expect(emirler()).toEqual(["open"]);
  });

  it("waits once more for whoever only cleared their throat after the name", () => {
    kur();
    act(() => duy({ told: "wants", text: "ııı" }));
    act(() => duy({ told: "wants", text: "Hmm." }));
    expect(emirler()).toEqual(["open"]);
    expect(SOR.sor).not.toHaveBeenCalled();
  });

  it("asks the ear for the answer to what it asks itself, and for no more than that", async () => {
    vi.useFakeTimers();
    localStorage.clear();
    const { rerender } = kur({ ...SESLI, sormadan: false });
    await act(async () => duy({ told: "wants", text: "Yarın hava nasıl?" }));
    expect(emirler()).toEqual(["open"]);

    kabuk.kulagaSoyle.mockClear();
    const soru = "YouTube'dan sakin bir müzik aç.";
    act(() => duy({ told: "wants", text: soru }));
    rerender({ sor: { ...SOR, soru, yanit: BILGISAYAR_GEREK } });
    expect(emirler()).toEqual(["ask"]);
    act(() => duy({ told: "wants", text: "Geliyorum abi", nameless: true }));
    expect(onBilgisayarAc).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(30_000));
    expect(emirler()).toEqual(["ask", "forget"]);
    vi.useRealTimers();
  });
});

describe("the user's words that sound like Phoenix's", () => {
  it("are the user's where another number is in them", () => {
    const soylenenler = ["Ses yüzde yirmi.", "Şu an çalan bir şey yok."];
    expect(kendiSozuMu("Ses yüzde yirmi dört.", soylenenler)).toBe(false);
    expect(kendiSozuMu("Ses %24", soylenenler)).toBe(false);
    expect(kendiSozuMu("Ses yüzde yirmi.", soylenenler)).toBe(true);
    expect(kendiSozuMu("Şu an çalan bir şey yok.", soylenenler)).toBe(true);
    // Words of two sentences are nobody's sentence.
    expect(kendiSozuMu("Yirmi şey çalan ses", soylenenler)).toBe(false);
  });
});

describe("a yes to a permission", () => {
  it.each([
    "Evet.",
    "Tamam, kabul ediyorum.",
    "Evet, izin veriyorum.",
    "Onaylıyorum, devam et.",
    "Hadi yap bunu.",
    "Yes, go ahead and allow it.",
    "Okay, do it.",
    "Peki.",
    "Hadi.",
    "Müsaade ettim.",
    "Yapsın.",
    "Tabii ki, buyur.",
    "Kesinlikle.",
    "Eyvallah, devam.",
    "Proceed.",
  ])("is one: %s", (soz) => {
    expect(izinYaniti(soz)).toBe("allow_once");
  });

  it.each(["Kalsın.", "Asla.", "Yapmasın.", "Yok, gerek yok.", "Şimdilik bekle.", "Never."])(
    "is a no: %s",
    (soz) => {
      expect(izinYaniti(soz)).toBe("deny");
    },
  );

  it("is not taken from what is said to a friend by the way", () => {
    expect(izinYaniti("Oldu.", true)).toBeNull();
    expect(izinYaniti("Geç, hadi.", true)).toBeNull();
    expect(izinYaniti("Evet.", true)).toBe("allow_once");
  });

  it.each([
    "Sesi yüzde 30 yap.",
    "Çatıyı mavi yap.",
    "Tamam, müziği durdurma.",
    "Şimdi dolar nasıl?",
    "Okay make it blue.",
    "Devam eden işi göster.",
  ])("is none: %s", (soz) => {
    expect(izinYaniti(soz)).not.toBe("allow_once");
  });
});

describe("a yes to all that comes", () => {
  it.each([
    "Hepsini kabul ediyorum.",
    "Tüm kodları kabul et.",
    "Bundan sonra kabul et.",
    "Bundan sonrakilerin hepsine izin veriyorum.",
    "Bütün komutları onaylıyorum, bir daha sorma.",
    "Artık bana sorma.",
    "Sormadan yap.",
    "Hepsine evet.",
    "Tamam, her şeye izin ver.",
    "Bana sormana gerek yok.",
    "Allow everything.",
    "Yes to all of them.",
    "Don't ask me again.",
  ])("is one: %s", (soz) => {
    expect(topluOnay(soz)).toBe("hepsi");
    expect(topluOnay(soz, true)).toBe("hepsi");
  });

  it("may come with a wish of its own, but only to Phoenix itself", () => {
    const soz = "Hepsini kabul ediyorum, ödevi de bitir.";
    expect(topluOnay(soz)).toBe("ve_is");
    expect(topluOnay(soz, true)).toBeNull();
  });

  it.each([
    "Evet.",
    "Kabul ediyorum.",
    "Hepsini sil.",
    "Hepsini kabul etmiyorum.",
    "Hepsini kabul etme.",
    "Bana sormadan yapma.",
    "Hepsini kabul ettin mi?",
    "Artık kabul et.",
    "Her şeyi kapat.",
  ])("is none: %s", (soz) => {
    expect(topluOnay(soz)).toBeNull();
  });

  it.each(["Yine sor.", "Bundan sonra bana sor.", "Bana sormadan yapma.", "Ask me first."])(
    "is taken back: %s",
    (soz) => {
      expect(yineSorMu(soz)).toBe(true);
    },
  );

  it.each(["Ali'ye saati sor.", "Sormadan yap.", "Bunu Claude'a sor."])(
    "is not taken back: %s",
    (soz) => {
      expect(yineSorMu(soz)).toBe(false);
    },
  );
});

describe("Phoenix's own words in what was heard", () => {
  it.each([
    ["Dinliyorum. Sesi kıs.", "Dinliyorum.", "Sesi kıs."],
    ["Evet dinliyorum sesi kıs", "Evet, dinliyorum.", "sesi kıs"],
    ["Seni dinliyorum. Ev çiz.", "Seni dinliyorum.", "Ev çiz."],
    ["Ev çiz.", "Dinliyorum.", "Ev çiz."],
    // Only from its beginning, and never all of it.
    ["Paint'i aç, dinliyorum.", "Dinliyorum.", "Paint'i aç, dinliyorum."],
    ["Dinliyorum.", "Dinliyorum.", "Dinliyorum."],
    ["Bir ev çiz.", "Bir bakayım.", "Bir ev çiz."],
    // The end of its question ran into the answer.
    ["ediyor musun? Tamam, kabul ediyorum.", "Kabul ediyor musun?", "Tamam, kabul ediyorum."],
    ["Musun. Evet.", "Kabul ediyor musun?", "Musun. Evet."],
  ])("%s", (duyulan, soylenen, kalan) => {
    expect(kendiSozsuz(duyulan, soylenen)).toBe(kalan);
  });
});

it("no word of Phoenix sounds as if it had not heard", () => {
  const { buyur, cekilir } = KARSILIKLAR.tr;
  const sozler = [...buyur, ...cekilir, ...(tepkiler("Medeni hukuk ödevimi yap.", "tr") ?? [])];
  expect(sozler.length).toBeGreaterThan(8);
  expect(sozler.join(" ")).not.toMatch(/efendim|buyur|sizi/i);
});

describe("what Phoenix says at once to a wish", () => {
  it.each([
    ["Paint'te bir ev çiz.", "tr", "Hemen çiziyorum."],
    ["Bana bir şiir yazar mısın?", "tr", "Tamam, yazıyorum."],
    ["Medeni hukuk ödevimi yap.", "tr", "Olur."],
    ["Şunu düzeltsene.", "tr", "Hemen düzeltiyorum."],
    ["Grubu bul, selam yaz ve gönder.", "tr", "Hemen gönderiyorum."],
    ["Şunu indir.", "tr", "Hemen indiriyorum."],
    ["Write a poem about rain.", "en", "Okay, writing it."],
    // Nothing fits what is asked or told: the answer itself is waited for.
    ["Sana ödevimi yap dedim.", "tr", null],
    ["Türkiye'nin başkenti neresi?", "tr", null],
    ["Çatısı kırmızı olsun.", "tr", null],
    ["Do you know who won?", "en", null],
  ] as const)("%s", (soz, dil, cevap) => {
    const sozler = tepkiler(soz, dil);
    if (cevap === null) {
      expect(sozler).toBeNull();
    } else {
      expect(sozler).toContain(cevap);
      expect(new Set(sozler).size).toBe(sozler?.length);
    }
  });
});

describe("what is said while the user waits", () => {
  it.each([
    ["Türkiye'nin başkenti neresi?", "bak"],
    ["Yarın dolar nasıl olacak", "bak"],
    ["Bana bir fıkra anlat.", "bak"],
    ["Şu dosyayı özetler misin?", "bak"],
    ["What's the weather like", "bak"],
    ["Paint'te bir ev çiz.", "yap"],
    ["Çatısı kırmızı olsun.", "yap"],
    ["Şunu düzeltsene.", "yap"],
    ["Write a poem about rain.", "yap"],
    ["Tamam, gerici.", null],
    ["İyi çalışmalar.", null],
    ["Seninle konuşmak güzel.", null],
    ["Nice work.", null],
  ])("%s", (soz, tur) => {
    expect(beklemeTuru(soz)).toBe(tur);
  });
});
