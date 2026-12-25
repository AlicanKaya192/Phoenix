import { describe, expect, it } from "vitest";
import { adiyla, projeIstegi, sohbetEmri } from "./sohbetEmri";

describe("which chat the user wants to speak in", () => {
  it.each([
    ["Şu chatten devam et.", null, ""],
    ["Bu projeye devam edicez.", null, ""],
    ["Bu projeye devam edeceğiz, giriş sayfasını ekle.", null, "giriş sayfasını ekle."],
    ["Tamam, açık olan sohbetten devam edelim", null, ""],
    ["Continue this chat.", null, ""],
    ["Odyssey projesine devam edelim.", "odyssey", ""],
    [
      "Kırmızı araba sohbetinden devam et ve tekerlekleri büyüt.",
      "kirmizi araba",
      "tekerlekleri büyüt.",
    ],
    ["En son sohbetten devam et.", "en son", ""],
    ["Go back to the market system project", "market system", ""],
  ])("goes on: %s", (metin, ad, kalan) => {
    expect(sohbetEmri(metin)).toEqual({ tur: "devam", ad, kalan });
  });

  it.each([
    ["Yeni sohbet aç.", ""],
    ["Yeni bir sohbet", ""],
    ["Start a new chat.", ""],
    ["Yeni sohbet aç, bana bir fıkra anlat.", "bana bir fıkra anlat."],
    [
      "Yeni bir projeye başlayalım, market sistemi kodla.",
      "Yeni bir projeye başlayalım, market sistemi kodla.",
    ],
  ])("begins anew: %s", (metin, kalan) => {
    expect(sohbetEmri(metin)).toEqual({ tur: "yeni", kalan });
  });

  it.each([
    "Devam et.",
    "Paint'i aç, ev çiz.",
    "Bu projede kaç dosya var?",
    "Projeyi özetle.",
    "Sohbeti kaydet.",
    "Yeni sayfa aç.",
    "What is new in this project?",
    "Müziğe devam et.",
    "",
  ])("says nothing of chats: %s", (metin) => {
    expect(sohbetEmri(metin)).toBeNull();
  });
});

describe("work that is a project's", () => {
  it.each([
    ["Bana bir web sitesi yap.", null],
    ["Market sistemi kodla", null],
    ["Yılan oyunu yapar mısın?", null],
    ["Fatura kesen bir uygulama geliştirelim.", null],
    ["Python'da bir program yaz.", null],
    ["Build me a small todo app.", null],
    ["Write a game that teaches chess", null],
    ["Odyssey projesinde giriş ekranını düzelt.", "odyssey"],
    ["Tamam, Market Sistemi projesine arama ekle", "market sistemi"],
    ["In the Odyssey project, fix the login page.", "odyssey"],
  ])("is known: %s", (metin, ad) => {
    expect(projeIstegi(metin)).toEqual({ ad });
  });

  it.each([
    "Ankara'da hava nasıl?",
    "Paint'te kırmızı bir araba çiz.",
    "Haftalık program hazırla.",
    "Bu siteyi mavi yap.",
    "Bu oyunu daha hızlı yap.",
    "Siteye bir menü ekle.",
    "Oyunu yap.",
    "Bu oyunu kodla.",
    "Yeni oyun yapma.",
    "Dün oyun yaptın mı?",
    "Hesap makinesi uygulamasını aç.",
    "Bu projesinde ne var?",
    "Make a game plan for tomorrow.",
    "Open the app.",
    "",
  ])("is no other work: %s", (metin) => {
    expect(projeIstegi(metin)).toBeNull();
  });
});

describe("the chat with a name", () => {
  const sohbet = (title: string, proje: string, last_event_at_ms: number) => ({
    title,
    proje,
    last_event_at_ms,
  });
  const ARABA = sohbet("Paint'te boş yere kırmızı bir araba çiz", "", 3);
  const ESKI = sohbet("Testleri düzelt", "odyssey", 1);
  const YENI = sohbet("Giriş sayfası", "Odyssey", 2);

  it("is found by its words or its project, the last used first", () => {
    const hepsi = [ESKI, ARABA, YENI];
    expect(adiyla("kırmızı araba", hepsi)).toBe(ARABA);
    expect(adiyla("odyssey'den", hepsi)).toBe(YENI);
    expect(adiyla("odyssey test", hepsi)).toBe(ESKI);
    expect(adiyla("en son", hepsi)).toBe(ARABA);
    expect(adiyla("market sistemi", hepsi)).toBeNull();
    expect(adiyla("en son", [])).toBeNull();
  });
});
