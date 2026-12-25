import { describe, expect, it } from "vitest";
import { type AnlikEmir, anlikEmir, saatSozu, tarihSozu } from "./anlikEmir";
import { sayi } from "./sayi";

const kabuk = (istek: Extract<AnlikEmir, { tur: "kabuk" }>["istek"]) => ({ tur: "kabuk", istek });

describe("what Phoenix does without an agent", () => {
  it.each<[string, AnlikEmir | ReturnType<typeof kabuk>]>([
    ["Saat kaç?", { tur: "saat" }],
    ["Şu an saat kaç oldu?", { tur: "saat" }],
    ["What time is it?", { tur: "saat" }],
    ["What's the time?", { tur: "saat" }],
    ["Bugün günlerden ne?", { tur: "tarih" }],
    ["Bugün ayın kaçı?", { tur: "tarih" }],
    ["What day is it today?", { tur: "tarih" }],
    ["What's the date?", { tur: "tarih" }],
    ["Sesi aç.", kabuk({ do: "louder" })],
    ["Sesi biraz daha yükseltir misin?", kabuk({ do: "louder" })],
    ["Turn the volume up, please.", kabuk({ do: "louder" })],
    ["Turn up the volume.", kabuk({ do: "louder" })],
    ["Louder.", kabuk({ do: "louder" })],
    ["Sesi kıs.", kabuk({ do: "quieter" })],
    ["Bilgisayarın sesini kısabilir misin?", kabuk({ do: "quieter" })],
    ["Can you turn it down?", kabuk({ do: "quieter" })],
    ["Sesi kapat.", kabuk({ do: "mute" })],
    ["Sessize al.", kabuk({ do: "mute" })],
    ["Mute.", kabuk({ do: "mute" })],
    ["Sesi yüzde 40 yap.", kabuk({ do: "loudness", percent: 40 })],
    ["Sesi %40'a getir.", kabuk({ do: "loudness", percent: 40 })],
    ["Sesi 60'ı alsana.", kabuk({ do: "loudness", percent: 60 })],
    ["Sesi kıssana.", kabuk({ do: "quieter" })],
    ["Müziği durduruver.", kabuk({ do: "pause" })],
    ["Paint'i açsana.", kabuk({ do: "open", name: "paint'i" })],
    ["Ses 70 olsun.", kabuk({ do: "loudness", percent: 70 })],
    ["Ses yüzde yirmi dört.", kabuk({ do: "loudness", percent: 24 })],
    ["Sesi elliye getir.", kabuk({ do: "loudness", percent: 50 })],
    ["Sesi yüzde yüz yap.", kabuk({ do: "loudness", percent: 100 })],
    ["Set the volume to twenty-five percent.", kabuk({ do: "loudness", percent: 25 })],
    // The ear takes one for the other, and nobody says that to a computer.
    ["Sesi kız.", kabuk({ do: "quieter" })],
    ["Sesi bir tık kıs.", kabuk({ do: "quieter" })],
    ["Müzik devam et.", kabuk({ do: "play" })],
    ["Sesi sonuna kadar aç.", kabuk({ do: "loudness", percent: 100 })],
    ["Sesi yarıya indir.", kabuk({ do: "loudness", percent: 50 })],
    ["Set the volume to 40 percent.", kabuk({ do: "loudness", percent: 40 })],
    ["Müziği durdur.", kabuk({ do: "pause" })],
    ["Şarkıyı duraklatır mısın?", kabuk({ do: "pause" })],
    ["Pause the music.", kabuk({ do: "pause" })],
    ["Müziği devam ettir.", kabuk({ do: "play" })],
    ["Müzik çal.", kabuk({ do: "play" })],
    ["Play music.", kabuk({ do: "play" })],
    ["Sonraki şarkıya geç.", kabuk({ do: "next" })],
    ["Şarkıyı değiştir.", kabuk({ do: "next" })],
    ["Next song.", kabuk({ do: "next" })],
    ["Bir önceki şarkıyı çal.", kabuk({ do: "previous" })],
    ["Previous track.", kabuk({ do: "previous" })],
    ["Paint'i aç.", kabuk({ do: "open", name: "paint'i" })],
    ["Hesap makinesini açar mısın?", kabuk({ do: "open", name: "hesap makinesini" })],
    ["Spotify uygulamasını aç", kabuk({ do: "open", name: "spotify" })],
    ["Open the calculator.", kabuk({ do: "open", name: "calculator" })],
    ["Tamam, Paint'i aç.", kabuk({ do: "open", name: "paint'i" })],
    ["Phoenix, sesi kıs lütfen.", kabuk({ do: "quieter" })],
    ["Launch Spotify", kabuk({ do: "open", name: "spotify" })],
  ])("%s", (soz, emir) => {
    expect(anlikEmir(soz)).toEqual(emir);
  });

  it.each([
    "Hesap makinesini aç, 125x8 yap.",
    "Paint'i aç ve ev çiz.",
    "Paint'i açıp ev çiz.",
    "Sesi %400 yap.",
    "Saat kaçta toplantım var?",
    "Saat beşte beni uyar.",
    "Bugün hava nasıl?",
    "Bugün ne yapsam?",
    "Sesini hiç beğenmedim.",
    "Müziği kim yaptı?",
    "Sesi açma.",
    "Aç.",
    "Bunu aç.",
    "Dosyayı aç.",
    "Projedeki en son dosyayı aç.",
    "Open the file and tell me what it says.",
    "What time is it in Tokyo?",
    "Tokyo'da saat kaç?",
    "Stop.",
    "",
  ])("is for the agent: %s", (soz) => {
    const emir = anlikEmir(soz);
    // What names no program is found out where the programs are known.
    expect(emir === null || (emir.tur === "kabuk" && emir.istek.do === "open")).toBe(true);
    if (/[,]| ve | and |açma|^(Aç|Bunu aç)\.$|Projedeki/.test(soz)) {
      expect(emir).toBeNull();
    }
  });

  it("says numbers in words up to a hundred", () => {
    expect([0, 7, 10, 24, 60, 99, 100].map((kac) => sayi(kac, "tr"))).toEqual([
      "sıfır",
      "yedi",
      "on",
      "yirmi dört",
      "altmış",
      "doksan dokuz",
      "yüz",
    ]);
    expect([0, 13, 20, 24, 99, 100].map((kac) => sayi(kac, "en"))).toEqual([
      "zero",
      "thirteen",
      "twenty",
      "twenty-four",
      "ninety-nine",
      "a hundred",
    ]);
  });

  it("says the time and the day as people say them", () => {
    const an = (saat: number, dakika: number) => new Date(2026, 11, 25, saat, dakika);
    expect(saatSozu(an(9, 41), "tr")).toBe("Saat dokuz kırk bir.");
    expect(saatSozu(an(14, 0), "tr")).toBe("Saat on dört.");
    expect(saatSozu(an(0, 5), "tr")).toBe("Saat sıfır sıfır beş.");
    expect(saatSozu(an(20, 30), "tr")).toBe("Saat yirmi otuz.");
    expect(saatSozu(an(9, 41), "en")).toBe("It's nine forty-one AM.");
    expect(saatSozu(an(12, 5), "en")).toBe("It's twelve oh five PM.");
    expect(saatSozu(an(0, 0), "en")).toBe("It's twelve AM.");
    expect(tarihSozu(an(9, 0), "tr")).toBe("Bugün yirmi beş Aralık, Cuma.");
    expect(tarihSozu(an(9, 0), "en")).toBe("Today is Friday, December twenty-five.");
  });
});
