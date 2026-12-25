import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  aniBul,
  geldiSozu,
  hatirlatmaEmri,
  kurulduSozu,
  neZamanCevabi,
  useHatirlatici,
} from "./hatirlatici";

/** A Friday, 16:20. */
const AN = new Date(2026, 11, 25, 16, 20);
const saati = (ms: number | null) => {
  if (ms === null) {
    return null;
  }
  const an = new Date(ms);
  const iki = (kac: number) => String(kac).padStart(2, "0");
  return `${an.getDate()} ${iki(an.getHours())}:${iki(an.getMinutes())}:${iki(an.getSeconds())}`;
};
const kurulan = (soz: string) => {
  const emir = hatirlatmaEmri(soz);
  return emir?.tur === "kur" ? [emir.ne, saati(aniBul(emir.zaman, AN))] : emir;
};

describe("what is to be reminded of, and when", () => {
  it.each([
    ["10 dakika sonra çayı hatırlat.", "çayı", "25 16:30:00"],
    [
      "Bana on beş dakika sonra Ahmet'i aramamı hatırlatır mısın?",
      "Ahmet'i aramamı",
      "25 16:35:00",
    ],
    ["Toplantıyı yarım saat sonra bana hatırlat", "toplantıyı", "25 16:50:00"],
    ["Bir saat on beş dakika sonra fırını kapatmayı hatırlat", "fırını kapatmayı", "25 17:35:00"],
    ["Bir buçuk saat sonra ilaç zamanı diye hatırlat", "ilaç zamanı diye", "25 17:50:00"],
    ["Saat 5'te toplantıyı hatırlat", "toplantıyı", "25 17:00:00"],
    ["Saat beş buçukta toplantıyı hatırlat", "toplantıyı", "25 17:30:00"],
    ["On yedi otuzda toplantıyı hatırlat", "toplantıyı", "25 17:30:00"],
    ["Saat 17.45'te toplantıyı hatırlat", "toplantıyı", "25 17:45:00"],
    ["Saat 3'te toplantıyı hatırlat", "toplantıyı", "26 15:00:00"],
    ["Akşam 8'de maçı hatırlat", "maçı", "25 20:00:00"],
    ["Yarın sabah 9'da doktoru aramayı hatırlat", "doktoru aramayı", "26 09:00:00"],
    ["Yarın saat 3'te ödevi hatırlat", "ödevi", "26 15:00:00"],
    ["Yarın ödevi hatırlat", "ödevi", "26 09:00:00"],
    ["Toplantı için saat 18:00'e hatırlatıcı kur", "toplantı için", "25 18:00:00"],
    ["Remind me to call my mom in 10 minutes.", "to call my mom", "25 16:30:00"],
    ["In half an hour remind me about the oven", "about the oven", "25 16:50:00"],
    ["Can you remind me at 5:30 pm to leave?", "to leave", "25 17:30:00"],
    ["Remind me tomorrow at nine to send it", "to send it", "26 09:00:00"],
  ])("%s", (soz, ne, an) => {
    const [bulunan, zaman] = kurulan(soz) as [string, string];
    expect([bulunan.replace(/^T/, "t"), zaman]).toEqual([ne, an]);
  });

  it.each([
    ["10 dakikalık zamanlayıcı kur", "25 16:30:00"],
    ["10 dakikaya alarm kur", "25 16:30:00"],
    ["Otuz saniye sonra beni uyar", "25 16:20:30"],
    ["Yarın sabah yedide beni uyandır", "26 07:00:00"],
    ["Set a timer for 5 minutes", "25 16:25:00"],
    ["Set a 5 minute timer", "25 16:25:00"],
    ["Wake me up at 7", "26 07:00:00"],
  ])("%s, whatever it is for", (soz, an) => {
    expect(kurulan(soz)).toEqual([null, an]);
  });

  it.each([
    "Dün saat 5'te ne dediğimi hatırlat",
    "Bana hatırlat bakalım",
    "10 dakika sonra bilgisayarı kapat",
    "Saat kaç?",
    "Hatırlatıcı uygulaması yaz",
    "Remind me what we did at 5",
    "Saat 25'te toplantıyı hatırlat",
  ])("leaves to the agent: %s", (soz) => {
    expect(hatirlatmaEmri(soz)).toBeNull();
  });

  it("knows who wants none any more, and who asks which there are", () => {
    for (const soz of [
      "Hatırlatıcıyı iptal et",
      "Bütün hatırlatıcıları sil",
      "Alarmı kapat",
      "Zamanlayıcıyı durdur",
      "Cancel the timer",
      "Delete all my reminders",
    ]) {
      expect(hatirlatmaEmri(soz), soz).toEqual({ tur: "iptal" });
    }
    for (const soz of [
      "Hangi hatırlatıcılar var?",
      "Hatırlatıcım var mı?",
      "What reminders do I have?",
    ]) {
      expect(hatirlatmaEmri(soz), soz).toEqual({ tur: "hangileri" });
    }
  });

  it("asks when, and takes a time alone as the answer", () => {
    expect(hatirlatmaEmri("Bana anahtarı almayı hatırlat")).toEqual({
      tur: "ne_zaman",
      ne: "anahtarı almayı",
    });
    expect(hatirlatmaEmri("Remind me to buy milk")).toEqual({ tur: "ne_zaman", ne: "to buy milk" });
    const zaman = (soz: string) => {
      const bulunan = neZamanCevabi(soz);
      return bulunan && saati(aniBul(bulunan, AN));
    };
    expect(zaman("On dakika sonra.")).toBe("25 16:30:00");
    expect(zaman("Saat 5'te hatırlat")).toBe("25 17:00:00");
    expect(zaman("At six")).toBe("25 18:00:00");
    expect(zaman("Boş ver")).toBeNull();
  });
});

describe("what is said of it", () => {
  it("tells the time it understood", () => {
    const anMs = new Date(2026, 11, 25, 17, 30).getTime();
    const yarin = new Date(2026, 11, 26, 9, 0).getTime();
    expect(kurulduSozu({ ne: "çayı", anMs }, AN, "tr", true)).toBe(
      "Tamam, hatırlatacağım. Saat on yedi otuz.",
    );
    expect(kurulduSozu({ ne: null, anMs: yarin }, AN, "tr", true)).toBe(
      "Tamam, haber vereceğim. Yarın saat dokuz.",
    );
    expect(kurulduSozu({ ne: null, anMs: yarin }, AN, "tr", false)).toBe(
      "Tamam, haber vereceğim. Yarın saat 09:00.",
    );
    expect(kurulduSozu({ ne: "to leave", anMs }, AN, "en", true)).toBe(
      "All right, I'll remind you. It's for five thirty PM.",
    );
    expect(kurulduSozu({ ne: null, anMs: AN.getTime() + 30_000 }, AN, "tr", true)).toBe(
      "Tamam, haber vereceğim.",
    );
  });

  it("says it back as it was asked for", () => {
    expect(geldiSozu("çayı", "tr")).toBe("Çayı hatırlatmamı istemiştin.");
    expect(geldiSozu("ilacı içmemi", "tr")).toBe("İlacı içmeni hatırlatmamı istemiştin.");
    expect(geldiSozu(null, "tr")).toBe("Süre doldu.");
    expect(geldiSozu("to call my mom", "en")).toBe("You wanted me to remind you to call your mom.");
    expect(geldiSozu(null, "en")).toBe("Time's up.");
  });
});

describe("the reminders that are set", () => {
  let an = AN.getTime();
  const simdi = () => an;
  const gec = (ms: number) => {
    an += ms;
    act(() => vi.advanceTimersByTime(ms));
  };
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    an = AN.getTime();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("come at their time, each once", () => {
    const geldi = vi.fn();
    const { result } = renderHook(() => useHatirlatici(simdi, geldi));
    act(() => result.current.kur({ ne: "iki", anMs: an + 120_000 }));
    act(() => result.current.kur({ ne: "bir", anMs: an + 60_000 }));
    expect(result.current.kurulular().map(({ ne }) => ne)).toEqual(["bir", "iki"]);
    gec(59_000);
    expect(geldi).not.toHaveBeenCalled();
    gec(1_000);
    expect(geldi.mock.calls).toEqual([[{ ne: "bir", anMs: AN.getTime() + 60_000 }]]);
    gec(600_000);
    expect(geldi).toHaveBeenCalledTimes(2);
    expect(result.current.kurulular()).toEqual([]);
  });

  it("outlive the window, and come late rather than never", () => {
    const ilk = renderHook(() => useHatirlatici(simdi, vi.fn()));
    act(() => ilk.result.current.kur({ ne: "çayı", anMs: an + 60_000 }));
    ilk.unmount();
    an += 3_600_000;
    const geldi = vi.fn();
    renderHook(() => useHatirlatici(simdi, geldi));
    act(() => vi.advanceTimersByTime(0));
    expect(geldi).toHaveBeenCalledOnce();
  });

  it("are gone once nobody wants them", () => {
    const geldi = vi.fn();
    const { result } = renderHook(() => useHatirlatici(simdi, geldi));
    expect(result.current.iptal()).toBe(0);
    act(() => result.current.kur({ ne: null, anMs: an + 60_000 }));
    act(() => expect(result.current.iptal()).toBe(1));
    gec(120_000);
    expect(geldi).not.toHaveBeenCalled();
  });

  it("are none where what was kept cannot be read", () => {
    localStorage.setItem("phoenix.sesli.hatirlatmalar", '[{"ne":3},"x"');
    const { result } = renderHook(() => useHatirlatici(simdi, vi.fn()));
    expect(result.current.kurulular()).toEqual([]);
    localStorage.setItem("phoenix.sesli.hatirlatmalar", '[{"ne":3,"anMs":"yarın"},null]');
    const { result: iki } = renderHook(() => useHatirlatici(simdi, vi.fn()));
    expect(iki.current.kurulular()).toEqual([]);
  });
});
