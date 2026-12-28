import { describe, expect, it } from "vitest";
import { type AnlikEmir, anlikEmir, anlikEmirler, saatSozu, tarihSozu } from "./anlikEmir";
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
    [
      "Spotify uygulamasını aç",
      kabuk({ do: "open", name: "spotify", address: "https://open.spotify.com/" }),
    ],
    ["Open the calculator.", kabuk({ do: "open", name: "calculator" })],
    ["Tamam, Paint'i aç.", kabuk({ do: "open", name: "paint'i" })],
    ["Phoenix, sesi kıs lütfen.", kabuk({ do: "quieter" })],
    ["Ekran parlaklığını kıs.", kabuk({ do: "dimmer" })],
    ["Parlaklığı biraz artır.", kabuk({ do: "brighter" })],
    ["Parlaklığı yüzde kırk yap.", kabuk({ do: "brightness", percent: 40 })],
    // The last word of a wish is the one most often misheard.
    ["Parlaklığı yüzde yetmiş yağı.", kabuk({ do: "brightness", percent: 70 })],
    ["Parlaklığı %70 yaptı.", kabuk({ do: "brightness", percent: 70 })],
    ["Sesi yüzde 40 yavrum.", kabuk({ do: "loudness", percent: 40 })],
    ["Bilim yüzde kaç?", kabuk({ do: "battery" })],
    ["Set the brightness to 70 percent.", kabuk({ do: "brightness", percent: 70 })],
    ["Brightness 30%.", kabuk({ do: "brightness", percent: 30 })],
    ["Dim the screen.", kabuk({ do: "dimmer" })],
    ["Şarjım ne kadar kaldı?", kabuk({ do: "battery" })],
    ["Pil yüzde kaç?", kabuk({ do: "battery" })],
    ["How much battery is left?", kabuk({ do: "battery" })],
    ["Aşağı kaydır.", kabuk({ do: "page_down" })],
    ["Sayfayı biraz aşağı kaydırır mısın?", kabuk({ do: "page_down" })],
    ["Scroll down a bit.", kabuk({ do: "page_down" })],
    ["Yukarı çık.", kabuk({ do: "page_up" })],
    ["Sayfanın sonuna in.", kabuk({ do: "to_end" })],
    ["En üste çık.", kabuk({ do: "to_top" })],
    ["Sonraki sekmeye geç.", kabuk({ do: "next_tab" })],
    ["Sekme değiştir.", kabuk({ do: "next_tab" })],
    ["Önceki sekme.", kabuk({ do: "previous_tab" })],
    ["Yeni sekme aç.", kabuk({ do: "new_tab" })],
    ["Geri git.", kabuk({ do: "back" })],
    ["Go back a page.", kabuk({ do: "back" })],
    ["Sonraki sayfaya geç.", kabuk({ do: "forward" })],
    ["Sayfayı yenile.", kabuk({ do: "reload" })],
    ["Tam ekran yap.", kabuk({ do: "full_screen" })],
    ["Masaüstünü göster.", kabuk({ do: "show_desktop" })],
    ["Bilgisayarı kilitle.", kabuk({ do: "lock" })],
    ["İndirilenleri aç.", kabuk({ do: "folder", which: "downloads" })],
    ["Belgelerimi aç", kabuk({ do: "folder", which: "documents" })],
    ["Müzik klasörünü aç", kabuk({ do: "folder", which: "music" })],
    ["Open my downloads folder.", kabuk({ do: "folder", which: "downloads" })],
    ["Ekranı kilitle", kabuk({ do: "lock" })],
    ["Lock my computer.", kabuk({ do: "lock" })],
    ["Bütün pencereleri küçült.", kabuk({ do: "show_desktop" })],
    ["Ekran görüntüsü al.", kabuk({ do: "screenshot" })],
    ["Take a screenshot.", kabuk({ do: "screenshot" })],
    [
      "YouTube'u aç.",
      kabuk({ do: "open", name: "youtube'u", address: "https://www.youtube.com/" }),
    ],
    [
      "Instagram'ı aç.",
      kabuk({ do: "open", name: "ınstagram'ı", address: "https://www.instagram.com/" }),
    ],
    ["Xbox'u aç.", kabuk({ do: "open", name: "xbox'u" })],
    ["GitHub'a gir.", kabuk({ do: "browse", address: "https://github.com/" })],
    ["Go to YouTube.", kabuk({ do: "browse", address: "https://www.youtube.com/" })],
    [
      "Google'da hava durumu ara.",
      kabuk({ do: "browse", address: "https://www.google.com/search?q=hava%20durumu" }),
    ],
    [
      "YouTube'da Barış Manço ara.",
      kabuk({
        do: "browse",
        address: "https://www.youtube.com/results?search_query=bar%C4%B1%C5%9F%20man%C3%A7o",
      }),
    ],
    [
      "Search YouTube for cat videos.",
      kabuk({
        do: "browse",
        address: "https://www.youtube.com/results?search_query=cat%20videos",
      }),
    ],
    [
      "Launch Spotify",
      kabuk({ do: "open", name: "spotify", address: "https://open.spotify.com/" }),
    ],
  ])("%s", (soz, emir) => {
    expect(anlikEmir(soz)).toEqual(emir);
  });

  it.each([
    "Hesap makinesini aç, 125x8 yap.",
    "Paint'i aç ve ev çiz.",
    "Paint'i açıp ev çiz.",
    "Sesi %400 yap.",
    "Saat kaçta toplantım var?",
    "Bugün hava nasıl, ne giyeyim?",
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
    "İnternette son haberleri ara.",
    "Google hisseleri ne kadar?",
    "Okula git.",
    "Sayfayı özetle.",
    "Bir önceki sayfada ne yazıyordu?",
    "Ekran görüntüsündeki hatayı düzelt.",
    "Pil neden çabuk bitiyor?",
    "Geri al.",
    "Parlaklığı %400 yap.",
    "Parlaklığı yüzde 70 yapma.",
    "Sesi yüzde 40 yapmasana.",
    "Sesi yüzde 40 yapamadım.",
    "Sesi yüzde 40 artır.",
    "Sesi yüzde 40 mı?",
    "Bilim ne kadar ilerledi?",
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

describe("the browser a site is opened in", () => {
  const YOUTUBE = "https://www.youtube.com/";
  it.each([
    ["Tamam şimdi Brave'i kullanarak YouTube aç.", "brave"],
    ["Brave tarayıcısından YouTube'u aç.", "brave"],
    ["Chrome'da YouTube aç", "chrome"],
    ["Open YouTube in Firefox", "firefox"],
  ])("is the one that was named with it: %s", (soz, browser) => {
    const istek = { do: "browse", address: YOUTUBE, browser };
    expect(anlikEmir(soz)).toEqual({ tur: "kabuk", istek });
  });
  it.each([
    ["Edge kullanma. Brave tarayıcısını kullan.", "brave"],
    ["H tarayıcısını kullanma. Brave tarayıcısını kullan.", "brave"],
    ["Bundan sonra Chrome kullan.", "chrome"],
    ["Don't use Edge. Use Brave.", "brave"],
  ])("is kept for all of them: %s", (soz, tarayici) => {
    expect(anlikEmirler(soz)).toEqual([{ emir: { tur: "tarayici", tarayici }, soz }]);
  });
  it("is no reason to take a wish from the agent", () => {
    expect(anlikEmir("Brave aç")).toEqual({ tur: "kabuk", istek: { do: "open", name: "brave" } });
    expect(anlikEmir("Brave'de yeni bir hesap oluştur")).toBeNull();
    expect(anlikEmir("Bilgisayarı kullan")).toBeNull();
    // A list of what was found plays nothing.
    expect(anlikEmir("YouTube'dan sakin bir müzik aç")).toBeNull();
  });
});
