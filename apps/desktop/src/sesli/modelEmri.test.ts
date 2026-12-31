import { describe, expect, it } from "vitest";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { anlasilanModel, modelAnilirMi, modelEmri, uygunCaba, yapacakOlan } from "./modelEmri";

const model = (id: string, name: string, ek: Partial<AgentModel> = {}): AgentModel => ({
  id,
  name,
  description: "",
  is_default: false,
  ...ek,
});
const MODELLER = new Map<AjanTuru, AgentModel[]>([
  [
    "claude",
    [
      model("default", "Default (recommended)", {
        description: "Opus 5.6 · Everyday",
        is_default: true,
      }),
      model("claude-opus-5-5", "Opus 5.5"),
      model("opus", "Opus 5.6"),
      model("opus[1m]", "Opus 5.6 (1M context)"),
      model("sonnet", "Sonnet 5.6"),
      model("haiku", "Haiku 5.5"),
      model("claude-fable-5-2", "Fable 5.2"),
      model("mythos", "Mythos 5"),
    ],
  ],
  ["codex", [model("gpt-6-terra", "GPT-6 Terra"), model("gpt-5.6-luna", "GPT-5.6 Luna")]],
  [
    "gemini",
    [
      model("gemini-3-flash", "Gemini 3 Flash"),
      model("gemini-3-pro-high", "Gemini 3 Pro"),
      model("gemini-3-flash-lite", "Gemini 3 Flash Lite"),
    ],
  ],
]);
/** Agent, model, effort and what is left; or only what it is. */
const oku = (metin: string, simdiki: AjanTuru = "claude") => {
  const emir = modelEmri(metin, MODELLER, simdiki);
  if (emir?.tur === "gec") {
    return [emir.ajan, emir.model?.id ?? null, emir.caba, emir.kalan];
  }
  return emir?.tur === "caba" ? [emir.caba, emir.kalan] : (emir?.tur ?? null);
};

describe("another model asked for aloud", () => {
  it.each([
    ["Opus'a geç.", ["claude", "opus", null, ""]],
    ["Phoenix, Sonnet modeline geç", ["claude", "sonnet", null, ""]],
    ["sonnete geçelim", ["claude", "sonnet", null, ""]],
    ["Fable'a geç", ["claude", "claude-fable-5-2", null, ""]],
    ["Mythos'a geç", ["claude", "mythos", null, ""]],
    ["Hayku'ya geçer misin?", ["claude", "haiku", null, ""]],
    ["Modeli Opus 5.5 yap", ["claude", "claude-opus-5-5", null, ""]],
    ["opus beş nokta beşe geç", ["claude", "claude-opus-5-5", null, ""]],
    ["Bu sohbeti Opus 5.6'ya geçir", ["claude", "opus", null, ""]],
    ["GPT 6'ya geç", ["codex", "gpt-6-terra", null, ""]],
    // As the ear wrote "cemini" and "klod".
    ["Cemna'ya geç.", ["gemini", null, null, ""]],
    ["Gemina'ya geç.", ["gemini", null, null, ""]],
    ["Clot'a geç.", ["claude", null, null, ""]],
    ["Luna modelini kullan", ["codex", "gpt-5.6-luna", null, ""]],
    ["Flash'a geç", ["gemini", "gemini-3-flash", null, ""]],
    ["Gemini Pro'ya geçmek istiyorum", ["gemini", "gemini-3-pro-high", null, ""]],
    ["Switch to Opus.", ["claude", "opus", null, ""]],
    ["please use the Sonnet model", ["claude", "sonnet", null, ""]],
  ])("is the one that is meant by “%s”", (metin, beklenen) => {
    expect(oku(metin)).toEqual(beklenen);
  });

  it.each([
    ["Gemini'ye geç", "gemini"],
    ["Claude'a geç", "claude"],
    ["Kodeks'e geç", "codex"],
    ["GPT'ye geç", "codex"],
    ["switch to Codex", "codex"],
  ])("leaves the model to the agent in “%s”", (metin, ajan) => {
    expect(oku(metin)).toEqual([ajan, null, null, ""]);
  });

  it.each([
    ["Opus'a düşük çabayla geç", ["claude", "opus", "low", ""]],
    ["Opus modeline geç, çabası orta olsun", ["claude", "opus", "medium", ""]],
    ["Sonnet'e ekstra yüksek çaba ile geç", ["claude", "sonnet", "xhigh", ""]],
    ["Sonnet'e en yüksek çabayla geç", ["claude", "sonnet", "max", ""]],
    ["Switch to Opus with high effort", ["claude", "opus", "high", ""]],
    ["Çabayı yüksek yap", ["high", ""]],
    ["orta çabaya geç", ["medium", ""]],
    ["set the effort to low", ["low", ""]],
  ])("takes the effort along in “%s”", (metin, beklenen) => {
    expect(oku(metin)).toEqual(beklenen);
  });

  it.each([
    ["Opus'a geç ve testleri çalıştır.", ["claude", "opus", null, "testleri çalıştır."]],
    ["Opus'a geç, bu sohbeti özetle", ["claude", "opus", null, "bu sohbeti özetle"]],
    ["Sonnet'e geç testleri çalıştır", ["claude", "sonnet", null, "testleri çalıştır"]],
    ["Switch to Opus and fix the tests", ["claude", "opus", null, "fix the tests"]],
  ])("gives back what else was wanted in “%s”", (metin, beklenen) => {
    expect(oku(metin)).toEqual(beklenen);
  });

  it.each(["Opus 4'e geç", "Zebra modeline geç", "switch to the Zebra model"])(
    "says that there is none for “%s”",
    (metin) => {
      expect(oku(metin)).toBe("yok");
    },
  );

  it.each([
    "Hangi modeldesin?",
    "şu an hangi model açık",
    "şu an hangi model açı?",
    "Which model are you using?",
    "which model are using?",
  ])("is asked for in “%s”", (metin) => {
    expect(oku(metin)).toBe("hangi");
  });

  it.each([
    "naber",
    "geç",
    "Sonraki şarkıya geç",
    "Gemini sitesini aç",
    "Opus hakkında ne düşünüyorsun?",
    "Opus Magnum filmine geç",
    "Opus'a geç kaldım",
    "Kullanıcı modelini değiştir",
    "Bunu yüksek çabayla yap",
    "Hangi model daha iyi?",
    "Kırmızı araba sohbetine geç",
    "Modeli Opus olan ajan hangisi?",
    "Opus 5.6 nasıl bir model?",
    "Bana love şarkısını aç",
    "use the high contrast theme",
  ])("leaves “%s” alone", (metin) => {
    expect(oku(metin)).toBeNull();
  });
});

describe("the wish as it is really said", () => {
  it.each([
    ["Şu anda bu kullandığımız chat'i Opus 5.6 yapsana.", ["claude", "opus", null, ""]],
    ["Doğrudan opus'a geç. 5.6", ["claude", "opus", null, ""]],
    ["Opusaya geç.", ["claude", "opus", null, ""]],
    ["Bu sohbeti Opus'a çevirsene", ["claude", "opus", null, ""]],
    ["Şu anki sohbeti Opus 5.6 ile devam et", ["claude", "opus", null, ""]],
    ["Mevcut sohbeti Sonnet'e geçirir misin?", ["claude", "sonnet", null, ""]],
    ["Bu chat Opus 5.6 olsun, high", ["claude", "opus", "high", ""]],
    ["Make this chat Opus 5.6", ["claude", "opus", null, ""]],
    ["Continue this conversation with Opus", ["claude", "opus", null, ""]],
  ])("“%s”", (metin, beklenen) => {
    expect(oku(metin, "gemini")).toEqual(beklenen);
  });

  it.each([
    "Opus'u kullandığımız dosyayı değiştir",
    "Gemini ile devam etme",
    "Opus ile Sonnet arasındaki fark ne?",
    "Opus 5.6 çıkmış mı?",
    "Burada kullandığımız rengi değiştir",
    "Bu sohbeti kapat",
  ])("is not in “%s”", (metin) => {
    expect(oku(metin, "claude")).toBeNull();
  });

  it("is taken from the agent only as a name with an effort", () => {
    const hangi = (adi: string) => {
      const emir = anlasilanModel(adi, MODELLER, "gemini");
      return emir.tur === "gec" ? [emir.ajan, emir.model?.id, emir.caba, emir.kalan] : emir.tur;
    };
    expect(hangi(" Opus 5.6 high")).toEqual(["claude", "opus", "high", ""]);
    expect(hangi("Sonnet.")).toEqual(["claude", "sonnet", null, ""]);
    expect(hangi("")).toBe("yok");
    expect(modelAnilirMi("Şunu Opusla konuşayım", MODELLER)).toBe(true);
    expect(modelAnilirMi("Bu sayfada ne yazıyor?", MODELLER)).toBe(false);
  });
});

describe("names as the ear writes them", () => {
  // Read by the ear itself, from sentences said by several voices.
  it.each([
    ["Cloud'a geç.", ["claude", null, null, ""]],
    ["Klot'a geç.", ["claude", null, null, ""]],
    ["Ops'a geç.", ["claude", "opus", null, ""]],
    ["OPS'a düşük çabayla geç.", ["claude", "opus", "low", ""]],
    ["soneti geç.", ["claude", "sonnet", null, ""]],
    ["sonnet modeline geç çabası orta olsun.", ["claude", "sonnet", "medium", ""]],
    ["haikuya geç.", ["claude", "haiku", null, ""]],
    ["mitosa geç.", ["claude", "mythos", null, ""]],
    ["Mitos'a geç.", ["claude", "mythos", null, ""]],
    ["Cemini'ye geç.", ["gemini", null, null, ""]],
    ["switch to Jiminy.", ["gemini", null, null, ""]],
    ["chat, GPT'ye geç.", ["codex", null, null, ""]],
    ["Chachapiti'ye geç.", ["codex", null, null, ""]],
    ["Çetri PT'ye geç.", ["codex", null, null, ""]],
    ["Chedgy PT'ye geç.", ["codex", null, null, ""]],
    ["Chedgy Pt'ye geç.", ["codex", null, null, ""]],
    ["Modeli Opus 5.6 Hygian.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 Hayyap", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 High-Up.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 ayya.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 High olarak değiştir.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 Hay olarak değiştir.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 Hay'a geç.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6 Haya geç.", ["claude", "opus", "high", ""]],
    ["modeli Opus 5.6H'a geç.", ["claude", "opus", null, ""]],
    ["Opus A'ya geç.", ["claude", "opus", null, ""]],
    ["Opus'a hay çabayla geç.", ["claude", "opus", "high", ""]],
    ["sonete lov çabayla geç.", ["claude", "sonnet", "low", ""]],
    ["sonete love çabayla geç.", ["claude", "sonnet", "low", ""]],
    ["Sonnet Lov'a geç.", ["claude", "sonnet", "low", ""]],
    ["sonet loğa geç.", ["claude", "sonnet", "low", ""]],
    ["modeli sonnet medium yap.", ["claude", "sonnet", "medium", ""]],
    ["Opus Extra High'a geç.", ["claude", "opus", "xhigh", ""]],
    ["Opus Max'a geç.", ["claude", "opus", "max", ""]],
    ["modeli Opus 5.6'ya.", ["claude", "opus", null, ""]],
    ["modeli cloda çevir.", ["claude", null, null, ""]],
    ["modeli Cloud'a çevir.", ["claude", null, null, ""]],
  ])("are the ones that were said in “%s”", (metin, beklenen) => {
    expect(oku(metin)).toEqual(beklenen);
  });

  it.each([
    ["Cloud ile bir hesap makinesi yaz.", "claude", "Claude ile bir hesap makinesi yaz."],
    ["bana Cloth ile bir yılan oyunu yaz.", "claude", "bana Claude ile bir yılan oyunu yaz."],
    ["bu kodu sonet yazsın.", "claude", "bu kodu sonet yazsın."],
    ["Bunu OPS'a yazdır.", "claude", "Bunu Opus'a yazdır."],
    ["Klot ile bir hesap makinesi yaz.", "claude", "Claude ile bir hesap makinesi yaz."],
    ["Bunu Cloud'a yazdır.", "claude", "Bunu Claude'a yazdır."],
    ["bunu kodexe yazdır.", "codex", "bunu kodexe yazdır."],
    ["Bunu Chedgy PT'ye yazdır.", "codex", "Bunu ChatGPT'ye yazdır."],
  ])("are put right for whom “%s” is handed to", (metin, ajan, duzgun) => {
    const biri = yapacakOlan(metin, MODELLER, "gemini");
    expect([biri?.ajan, biri?.metin]).toEqual([ajan, duzgun]);
  });

  it.each(["Google Cloud ile bir site kur", "PT ile bir program yap", "Cloud nedir?"])(
    "are none in “%s”",
    (metin) => {
      expect(yapacakOlan(metin, MODELLER, "gemini")).toBeNull();
    },
  );
});

describe("another agent or model named for one piece of work", () => {
  const kim = (metin: string, simdiki: AjanTuru = "gemini") => {
    const biri = yapacakOlan(metin, MODELLER, simdiki);
    return biri && [biri.ajan, biri.model?.id ?? null, biri.caba];
  };
  it.each([
    ["Bana Claude ile bir hesap makinesi yaz.", ["claude", null, null]],
    ["Bu kodu Claude yazsın", ["claude", null, null]],
    ["Bunu Claude'a yazdır", ["claude", null, null]],
    ["Kodları Opus'la yaz", ["claude", "opus", null]],
    ["Opus 5.5 kullanarak testleri düzelt", ["claude", "claude-opus-5-5", null]],
    ["Sonnet modeliyle bir site hazırlar mısın?", ["claude", "sonnet", null]],
    ["Claude'a söyle, giriş ekranını kodlasın", ["claude", null, null]],
    ["Kodeks'e yaptır", ["codex", null, null]],
    ["Opus ile yüksek çabayla bir yılan oyunu yaz", ["claude", "opus", "high"]],
    ["Bu işi GPT 6 Terra'ya ver", ["codex", "gpt-6-terra", null]],
    ["Write a calculator with Claude.", ["claude", null, null]],
    ["Have Codex fix the tests", ["codex", null, null]],
    ["Ask Opus to write a snake game", ["claude", "opus", null]],
    ["Use Claude to build a website", ["claude", null, null]],
  ])("is the one that is meant by “%s”", (metin, beklenen) => {
    expect(kim(metin)).toEqual(beklenen);
  });

  it.each([
    "Bir hesap makinesi yaz",
    "Claude ile ilgili bir yazı yaz",
    "Claude ile konuşan bir bot yaz",
    "Gemini ile Claude'u karşılaştıran bir tablo yap",
    "Claude ne zaman çıktı?",
    "Claude'a geç",
    "Claude hakkında bir şiir yaz",
    "Bana bir sone yaz",
    "Write an email about my chat with Claude to Ada",
  ])("is nobody in “%s”", (metin) => {
    expect(kim(metin)).toBeNull();
  });
});

describe("the effort a model is set to", () => {
  it.each([
    ["high", ["low", "medium", "high", "max"], "high"],
    ["high", ["low", "medium"], "medium"],
    ["xhigh", ["low", "medium", "high"], "high"],
    ["minimal", ["low", "high"], "low"],
    ["high", [], null],
    ["high", undefined, null],
  ])("is for %s of %j %s", (istenen, olanlar, beklenen) => {
    expect(uygunCaba(istenen, olanlar)).toBe(beklenen);
  });
});
