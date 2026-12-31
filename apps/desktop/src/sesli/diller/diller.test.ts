import { afterEach, describe, expect, it } from "vitest";
import { anlikEmir, saatSozu, tarihSozu } from "../anlikEmir";
import {
  acYaniti,
  cekilMi,
  durMu,
  izinYaniti,
  KARSILIKLAR,
  mikrofonKapatMi,
  susMu,
  topluOnay,
  vazgecMi,
  yineSorMu,
} from "../karsiliklar";
import { SESLI_DILLER } from "../sesliAyari";
import { sohbetEmri } from "../sohbetEmri";
import { soylenecek } from "../soylenecek";
import { hazirTepkiler } from "../tepki";
import { dildeKonus, EK_DILLER, type EkDil } from "./index";

interface Sozler {
  evet: string;
  hayir: string;
  dur: string;
  cekil: string;
  mikrofon: string;
  hepsi: string;
  yineSor: string;
  saat: string;
  tarih: string;
  yeni: string;
  ses: string;
  durdur: string;
  ac: readonly [string, string];
  /** Something for the agent, which nothing here may take for its own. */
  ajana: string;
}

/** As somebody would say it, with the signs the ear writes. */
const SOYLENEN: Record<EkDil, Sozler> = {
  de: {
    evet: "Ja, mach das.",
    hayir: "Nein, lieber nicht.",
    dur: "Stopp!",
    cekil: "Auf Wiedersehen.",
    mikrofon: "Schalte das Mikrofon aus.",
    hepsi: "Frag mich nicht mehr.",
    yineSor: "Frag mich wieder.",
    saat: "Wie spät ist es?",
    tarih: "Welcher Tag ist heute?",
    yeni: "Öffne einen neuen Chat.",
    ses: "Mach die Musik lauter, bitte.",
    durdur: "Stopp die Musik.",
    ac: ["Öffne den Taschenrechner.", "taschenrechner"],
    ajana: "Schreibe mir ein Gedicht über den Regen und speichere es.",
  },
  fr: {
    evet: "Oui, vas-y.",
    hayir: "Non.",
    dur: "Arrête !",
    cekil: "Au revoir.",
    mikrofon: "Coupe le micro.",
    hepsi: "Ne me demande plus.",
    yineSor: "Demande-moi à nouveau.",
    saat: "Quelle heure est-il ?",
    tarih: "Quel jour sommes-nous ?",
    yeni: "Ouvre une nouvelle conversation.",
    ses: "Monte le son, s'il te plaît.",
    durdur: "Arrête la musique.",
    ac: ["Ouvre la calculatrice.", "calculatrice"],
    ajana: "Écris-moi un poème sur la pluie et enregistre-le.",
  },
  id: {
    evet: "Ya, silakan.",
    hayir: "Tidak, jangan.",
    dur: "Berhenti!",
    cekil: "Sampai jumpa.",
    mikrofon: "Matikan mikrofon.",
    hepsi: "Jangan tanya lagi.",
    yineSor: "Tanya aku lagi.",
    saat: "Jam berapa sekarang?",
    tarih: "Hari ini tanggal berapa?",
    yeni: "Buat obrolan baru.",
    ses: "Keraskan suaranya.",
    durdur: "Hentikan musik.",
    ac: ["Buka kalkulator.", "kalkulator"],
    ajana: "Tulis puisi tentang hujan lalu simpan.",
  },
  ja: {
    evet: "はい、お願いします。",
    hayir: "いいえ、やめて。",
    dur: "止めて！",
    cekil: "さようなら。",
    mikrofon: "マイクを切って。",
    hepsi: "もう聞かないで。",
    yineSor: "また聞いて。",
    saat: "今何時ですか？",
    tarih: "今日は何曜日ですか？",
    yeni: "新しいチャットを開いて。",
    ses: "音量を上げて。",
    durdur: "音楽を止めて。",
    ac: ["電卓を開いて。", "電卓"],
    ajana: "雨についての詩を書いて保存して。",
  },
  ko: {
    evet: "네, 해 줘.",
    hayir: "아니요, 하지 마.",
    dur: "멈춰!",
    cekil: "안녕히 계세요.",
    mikrofon: "마이크 꺼 줘.",
    hepsi: "이제 묻지 마.",
    yineSor: "다시 물어봐.",
    saat: "지금 몇 시야?",
    tarih: "오늘 무슨 요일이야?",
    yeni: "새 채팅 열어 줘.",
    ses: "소리 키워 줘.",
    durdur: "음악 멈춰.",
    ac: ["계산기 열어 줘.", "계산기"],
    ajana: "비에 대한 시를 써서 저장해 줘.",
  },
  "pt-BR": {
    evet: "Sim, pode fazer.",
    hayir: "Não, obrigado.",
    dur: "Pare!",
    cekil: "Até logo.",
    mikrofon: "Desligue o microfone.",
    hepsi: "Não pergunte mais.",
    yineSor: "Pergunte de novo.",
    saat: "Que horas são?",
    tarih: "Que dia é hoje?",
    yeni: "Abra uma nova conversa.",
    ses: "Aumente o volume.",
    durdur: "Pare a música.",
    ac: ["Abra a calculadora.", "calculadora"],
    ajana: "Escreva um poema sobre a chuva e salve.",
  },
  ru: {
    evet: "Да, давай.",
    hayir: "Нет, не надо.",
    dur: "Стоп!",
    cekil: "До свидания.",
    mikrofon: "Выключи микрофон.",
    hepsi: "Больше не спрашивай.",
    yineSor: "Спрашивай снова.",
    saat: "Сколько сейчас времени?",
    tarih: "Какой сегодня день?",
    yeni: "Открой новый чат.",
    ses: "Сделай погромче.",
    durdur: "Останови музыку.",
    ac: ["Открой калькулятор.", "калькулятор"],
    ajana: "Напиши стихотворение о дожде и сохрани его.",
  },
  zh: {
    evet: "好的，可以。",
    hayir: "不要。",
    dur: "停！",
    cekil: "再见。",
    mikrofon: "关闭麦克风。",
    hepsi: "不用再问了。",
    yineSor: "以后再问我。",
    saat: "现在几点？",
    tarih: "今天星期几？",
    yeni: "打开新的聊天。",
    ses: "声音大一点。",
    durdur: "停止音乐。",
    ac: ["打开计算器。", "计算器"],
    ajana: "写一首关于雨的诗，然后保存。",
  },
};

afterEach(() => dildeKonus("tr"));

describe.each(Object.entries(SOYLENEN) as [EkDil, Sozler][])("spoken to in %s", (dil, soz) => {
  it("tells a yes from a no", () => {
    dildeKonus(dil);
    expect(izinYaniti(soz.evet)).toBe("allow_once");
    expect(izinYaniti(soz.hayir)).toBe("deny");
    expect(acYaniti(soz.evet)).toBe("allow_once");
    expect(acYaniti(soz.hayir)).toBe("deny");
    expect(izinYaniti(soz.ajana)).toBeNull();
    expect(topluOnay(soz.hepsi)).toBe("hepsi");
    expect(topluOnay(soz.evet)).toBeNull();
    expect(yineSorMu(soz.yineSor)).toBe(true);
    expect(yineSorMu(soz.hepsi)).toBe(false);
  });

  it("stops, goes away and lets the microphone go when told, and at nothing else", () => {
    dildeKonus(dil);
    expect(durMu(soz.dur)).toBe(true);
    expect(cekilMi(soz.cekil)).toBe(true);
    expect(mikrofonKapatMi(soz.mikrofon)).toBe(true);
    for (const biri of [durMu, cekilMi, mikrofonKapatMi, susMu, vazgecMi]) {
      expect(biri(soz.ajana)).toBe(false);
      expect(biri(soz.durdur)).toBe(false);
    }
  });

  it("does the small things itself and leaves the rest to the agent", () => {
    dildeKonus(dil);
    expect(anlikEmir(soz.saat)).toEqual({ tur: "saat" });
    expect(anlikEmir(soz.tarih)).toEqual({ tur: "tarih" });
    expect(anlikEmir(soz.ses)).toEqual({ tur: "kabuk", istek: { do: "louder" } });
    expect(anlikEmir(soz.durdur)).toEqual({ tur: "kabuk", istek: { do: "pause" } });
    expect(anlikEmir(soz.ac[0])).toMatchObject({ istek: { do: "open", name: soz.ac[1] } });
    expect(sohbetEmri(soz.yeni)).toEqual({ tur: "yeni", kalan: "" });
    expect(anlikEmir(soz.ajana)).toBeNull();
    expect(sohbetEmri(soz.ajana)).toBeNull();
  });

  it("says the time and the day in that language", () => {
    const an = new Date(2026, 11, 31, 14, 35);
    expect(saatSozu(an, dil)).toMatch(/14\D{1,4}35|2\D{1,4}35/);
    expect(tarihSozu(an, dil)).toMatch(/31/);
  });
});

it("has all it says itself in each language Phoenix is spoken to in", () => {
  expect(Object.keys(EK_DILLER).sort()).toEqual(
    SESLI_DILLER.filter((dil) => dil !== "tr" && dil !== "en").sort(),
  );
  const ingilizce = Object.entries(KARSILIKLAR.en);
  for (const dil of SESLI_DILLER) {
    expect(Object.keys(KARSILIKLAR[dil]).sort()).toEqual(ingilizce.map(([ad]) => ad).sort());
    expect(new Set(hazirTepkiler(dil)).size).toBeGreaterThan(1);
    if (dil !== "en") {
      expect(KARSILIKLAR[dil].buyur).not.toEqual(KARSILIKLAR.en.buyur);
    }
  }
});

it("does not take the words of another language for a wish", () => {
  dildeKonus("de");
  expect(anlikEmir("Saat kaç?")).toBeNull();
  dildeKonus("tr");
  expect(anlikEmir("Wie spät ist es?")).toBeNull();
  expect(anlikEmir("Saat kaç?")).toEqual({ tur: "saat" });
});

it("says a sentence that ends without a space after it as soon as it is whole", () => {
  expect(soylenecek("計算機を開きました。次は", 0, false)).toEqual({
    metin: "計算機を開きました。",
    sonra: 10,
  });
  expect(soylenecek("已经打开了", 0, false).metin).toBe("");
});
