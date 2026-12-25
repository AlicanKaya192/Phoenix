import type { SesliDil } from "./sesliAyari";

interface Karsiliklar {
  /** Said when the user said only the name; one after the other, so that it is not always the same. */
  buyur: readonly string[];
  /** Said while the answer takes its time. */
  bekle: readonly string[];
  /** Said when it is sent away. */
  cekilir: readonly string[];
  /** Said when its work was stopped. */
  durdu: string;
  /** What the agent needs a permission for. */
  izin: Record<IzinIsi, string>;
  /** Said of what may do harm. */
  riskli: string;
  kabulMu: string;
  /** Asks for the one button it is about to press. */
  basayimMi: (oge: string) => string;
  /** For what cannot be made good again. */
  elinle: string;
  /** Said when the answer was neither a yes nor a no. */
  anlamadim: string;
}

/** What a permission is for, as far as it is said aloud. */
export type IzinIsi = "komut" | "dosya" | "program" | "baska";

/** What Phoenix says of its own, in the language it is spoken to in. */
export const KARSILIKLAR: Record<SesliDil, Karsiliklar> = {
  tr: {
    buyur: ["Evet efendim?", "Buyurun?", "Sizi dinliyorum.", "Efendim?"],
    bekle: ["Hemen bakıyorum.", "Bir saniye."],
    cekilir: ["Tamam efendim.", "Buradayım, çağırman yeter."],
    durdu: "Durdurdum.",
    izin: {
      komut: "Bir komut çalıştırmam gerekiyor.",
      dosya: "Bir dosyayı değiştirmem gerekiyor.",
      program: "Açık bir programda işlem yapmam gerekiyor.",
      baska: "Bunun için iznin gerekiyor.",
    },
    riskli: "Riskli olabilir.",
    kabulMu: "Kabul ediyor musun?",
    basayimMi: (oge) => `“${oge}”, buna basayım mı?`,
    elinle: "Geri alınamayabilir, bunu elinle onayla.",
    anlamadim: "Kabul et ya da reddet de.",
  },
  en: {
    buyur: ["Yes?", "I'm listening.", "How can I help?", "Go ahead."],
    bekle: ["Let me see.", "One moment."],
    cekilir: ["All right.", "I'm here when you need me."],
    durdu: "Stopped.",
    izin: {
      komut: "I need to run a command.",
      dosya: "I need to change a file.",
      program: "I need to do something in an open program.",
      baska: "I need your permission for this.",
    },
    riskli: "It may be risky.",
    kabulMu: "Do you allow it?",
    basayimMi: (oge) => `“${oge}”, shall I press it?`,
    elinle: "It may not be undone, so please confirm it by hand.",
    anlamadim: "Say allow or deny.",
  },
};

const SON_SOZLER = new Set(
  [
    ["yok", "hayır", "tamam", "tamamdır", "teşekkürler", "teşekkür ederim", "sağ ol", "yeter"],
    ["bu kadar", "gerek yok", "yok teşekkürler", "hayır teşekkürler", "tamam teşekkürler"],
    ["no", "nothing", "ok", "okay", "thanks", "thank you", "no thanks", "no thank you"],
    ["that's all", "that is all"],
  ].flat(),
);

/**
 * Whether that only ends the talk. After a question of the agent's the same words are its answer,
 * so nobody is to ask this then.
 */
export function sonSozMu(metin: string): boolean {
  return SON_SOZLER.has(kelimeler(metin).join(" "));
}

/** Said along with it, and changes nothing about it. */
const YANINDA = new Set(
  [
    ["tamam", "tamamdır", "peki", "hadi", "haydi", "artık", "şimdi", "sen", "lütfen", "bence"],
    ["phoenix", "efendim", "teşekkürler", "teşekkür", "ederim", "sağ", "ol", "şimdilik"],
    ["ok", "okay", "now", "please", "thanks", "thank", "you", "you're", "can", "well"],
  ].flat(),
);
const CEKIL: readonly RegExp[] = [
  // The endings are those of a wish; "çekilme" is the opposite of one.
  /^(hemen )?((geri|kenara) )?çekil(ebilirsin|in|sene|iver)?$/,
  /^(hemen |kendini |ekranı |adayı |pencereni )*(kapan|kapat|gizlen|kaybol)(abilirsin|ın|sana|ıver)?( kendini| gitsin)?$/,
  /^(hemen )?(git|gidebilirsin|uzaklaş|yok ol)( başımdan| buradan)?$/,
  /^(artık )?(sus|sessiz ol|konuşma|dinleme|beni dinleme|dinlemeyi (bırak|kes|durdur)|uyu|uyku moduna geç)$/,
  /^(sonra|daha sonra|yarın|birazdan) (görüşürüz|konuşuruz|devam ederiz|bakarız)$/,
  /^(görüşürüz|görüşmek üzere|hoşça ?kal|güle güle|bay bay|baybay|iyi (geceler|günler|akşamlar))$/,
  /^(boş ?ver|yok bir şey|bir şey yok|(bu|o) kadar( yeter)?|işim (bitti|yok)|gerek kalmadı)$/,
  /^(beni )?rahat bırak( beni)?$|^(sana )?ihtiyacım (yok|kalmadı)$/,
  /^((just )?(go|get) (away|lost|to sleep)|go|leave|leave me( alone)?|step (back|aside)|back off)$/,
  /^(close|hide|dismiss|shut down|turn off)( yourself| now| the window)?$|^(shut up|be quiet|quiet|silence)$/,
  /^(dismissed|stand down|withdraw|disappear|vanish|sleep|that will be all|that'll be all)$/,
  /^(good ?bye|bye|bye bye|see|see (later|tomorrow|soon)|good ?night|later|talk later|not)$/,
  /^(stop listening|don't listen|never ?mind|forget it|i'm done|we're done|i am done|all done)$/,
  /^(that's|that is|it's|it is) (all|it|enough|over)( (good ?)?bye)?$/,
];

/**
 * Whether it is sent away. That is for Phoenix itself, not for the agent: to close a program, one
 * says which.
 */
export function cekilMi(metin: string): boolean {
  const soz = oz(metin);
  return CEKIL.some((kalip) => kalip.test(soz));
}

/** The agent's words for one who only wanted to be left alone; `spoken.rs` tells it to say them. */
const VEDALAR = new Set(["görüşürüz", "goodbye"]);

/** Whether the agent understood that it was sent away. */
export function vedaMi(yanit: string): boolean {
  return VEDALAR.has(kelimeler(yanit).join(" "));
}

const DUR = new Set(
  [
    ["dur", "durdur", "dur dur", "dur dur dur", "bir dur", "hayır dur", "yok dur", "dur yapma"],
    ["yapma", "yapma dur", "iptal", "iptal et", "vazgeç", "vazgeçtim", "bırak", "kes", "yeter"],
    ["kapat", "hemen dur", "hemen durdur", "işi durdur", "işlemi durdur", "işlemi iptal et"],
    ["bunu durdur", "bunu iptal et", "durabilirsin", "devam etme", "gerek yok", "hayır yapma"],
    ["stop", "stop it", "stop that", "no stop", "stop stop", "cancel", "cancel it", "cancel that"],
    ["abort", "don't", "don't do it", "don't do that", "halt", "wait stop", "close it", "enough"],
  ].flat(),
);

/** Whether that stops the work; asked only while there is any. */
export function durMu(metin: string): boolean {
  return DUR.has(oz(metin));
}

const SUS: readonly RegExp[] = [
  /(söyle|anlat|oku|açıkla|say)m(e|a)(ne|na|nıza|nize)? gerek yok|(söyle|anlat|oku|açıkla)m(e|a)n gerekmez/,
  /^(\S+ ){0,2}(söyleme|anlatma|okuma|açıklama)$/,
  /^(sus|sessiz ol|konuşma|kısa kes|kes|yeter|anladım|anladım anladım|anlaşıldı|biliyorum|geç|geçelim|gerek yok|tamamdır)$/,
  /no need to (say|tell|read|explain)|(don't|do not) (have to|need to) (say|tell|read|explain)/,
  /^(\S+ )?(stop|quit) (talking|speaking|reading|explaining)$/,
  /^(skip( it| that)?|got it|i know|i get it|i understand|understood|hush|quiet|be quiet|shut up)$/,
];

/** Whether whoever says that over Phoenix's words only wants to hear no more of them. */
export function susMu(metin: string): boolean {
  const soz = oz(metin);
  return soz === "" || durMu(metin) || SUS.some((kalip) => kalip.test(soz));
}

/** Fewer words than these may be in anybody's sentence. */
const EN_AZ_KENDI = 3;

/** Whether what was heard are only the words Phoenix said itself just then. */
export function kendiSozuMu(duyulan: string, soylenen: string): boolean {
  const kendi = new Set(kelimeler(soylenen));
  const soz = kelimeler(duyulan);
  const ortak = soz.filter((kelime) => kendi.has(kelime)).length;
  return soz.length >= EN_AZ_KENDI && ortak >= soz.length * 0.7;
}

/** What was said without the words that only go along with it. */
function oz(metin: string): string {
  return kelimeler(metin)
    .filter((kelime) => !YANINDA.has(kelime))
    .join(" ");
}

const HAYIR =
  /^(hayır|yok|olmaz|yapma|etme|verme|reddet|reddediyorum|istemiyorum|dur|durdur|vazgeç|iptal|no|not|don't|deny|denied|reject|refuse|stop|cancel)$/;
const EVET =
  /^(evet|kabul|onayla|onaylıyorum|onaylandı|izin|olur|tamam|tamamdır|yap|yapabilirsin|bas|basabilirsin|devam|elbette|tabii|tabi|yes|yeah|yep|allow|allowed|accept|approve|approved|okay|ok|sure|press)$/;
/** Whoever says more than this is not only answering. */
const EN_UZUN_YANIT = 6;

/** Whether that gives a permission. `null` where it says neither; one no in it is a no. */
export function izinYaniti(metin: string): "allow_once" | "deny" | null {
  const soz = kelimeler(metin);
  if (soz.length > EN_UZUN_YANIT) {
    return null;
  }
  if (soz.some((kelime) => HAYIR.test(kelime))) {
    return "deny";
  }
  return soz.some((kelime) => EVET.test(kelime)) ? "allow_once" : null;
}

function kelimeler(metin: string): string[] {
  return (
    metin
      .toLocaleLowerCase("tr")
      .replace(/[.,!?…]/g, " ")
      .replace(/’/g, "'")
      .split(/\s+/)
      .filter(Boolean)
      // An English "I" is another letter in Turkish.
      .map((kelime) => kelime.replace(/^ı(?=$|'|t$|t'|s$)/, "i"))
  );
}
