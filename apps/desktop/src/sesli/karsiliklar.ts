import { EK_DILLER, ekDil, kisaMi, sadeEk } from "./diller";
import { sayi, sayiMi } from "./sayi";
import type { SesliDil } from "./sesliAyari";

export interface Karsiliklar {
  /** Said when the user said only the name; one after the other, so that it is not always the same. */
  buyur: readonly string[];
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
  /** Said once nothing more is asked, and once it is again. */
  sormam: string;
  sorarim: string;
  /** Said as a program opens. */
  aciyorum: string;
  /** Said once another chat is gone on with, by its first words. */
  devam: (baslik: string) => string;
  yeniSohbet: string;
  sohbetYok: string;
  sesDuzeyi: (yuzde: number) => string;
  parlaklik: (yuzde: number) => string;
  pil: (yuzde: number, sarjda: boolean) => string;
  calanYok: string;
  hangiSehir: string;
  /** Asked of a reminder without a time. */
  neZaman: string;
  /** Asked where only the setting for other programs is in the way. */
  bilgisayarAcayimMi: string;
  /** Said where it is switched on without a question, as the user wants it for what they say. */
  bilgisayarAcildi: string;
  /** Said after a no: the same is done without those windows. */
  arkadaYapiyorum: string;
  /** Said where that cannot be done so. */
  arkadaOlmaz: string;
  vazgecildi: string;
  bilgisayarAcilmadi: string;
  /** Said once the user named their browser. */
  tarayicida: (ad: string) => string;
  /** Said as the microphone goes off, for nothing said is heard from there on. */
  mikrofonKapandi: string;
  /** Said of the model the user speaks with; `caba` is `null` where nobody chose one. */
  suAnki: (ad: string, caba: string | null) => string;
  /** Said once it is another one. */
  modelOldu: (ad: string, caba: string | null) => string;
  modelYok: string;
  modelOlmadi: string;
  /** The agent that is to be left has not finished. */
  modelCalisiyor: string;
  /** Said as the one the user named takes a piece of work. */
  oYapacak: (ad: string) => string;
  /** Whether there was any to be taken back. */
  hatirlatmaz: (varMiydi: boolean) => string;
}

/** Something to look up, or something to do. */
export type BeklemeTuru = "bak" | "yap";

/** What a permission is for, as far as it is said aloud. */
export type IzinIsi = "komut" | "dosya" | "program" | "baska";

/** What Phoenix says of its own, in the language it is spoken to in. */
export const KARSILIKLAR: Record<SesliDil, Karsiliklar> = {
  tr: {
    buyur: ["Dinliyorum.", "Buradayım, söyle.", "Evet, dinliyorum.", "Seni dinliyorum."],
    cekilir: ["Tamam, görüşürüz.", "Buradayım, çağırman yeter."],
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
    anlamadim: "Evet mi, hayır mı?",
    sormam: "Tamam, bundan sonra sormadan yapıyorum.",
    sorarim: "Tamam, yine soracağım.",
    aciyorum: "Açıyorum.",
    devam: (baslik) => `Tamam, “${baslik}” sohbetinden devam ediyoruz.`,
    yeniSohbet: "Yeni sohbet, dinliyorum.",
    sohbetYok: "Öyle bir sohbet bulamadım.",
    sesDuzeyi: (yuzde) => `Ses yüzde ${sayi(yuzde, "tr")}.`,
    parlaklik: (yuzde) => `Parlaklık yüzde ${sayi(yuzde, "tr")}.`,
    pil: (yuzde, sarjda) => `Pil yüzde ${sayi(yuzde, "tr")}${sarjda ? ", fişe takılı" : ""}.`,
    calanYok: "Şu an çalan bir şey yok.",
    hangiSehir: "Hangi şehir için?",
    neZaman: "Ne zaman hatırlatayım?",
    bilgisayarAcayimMi:
      "Bunun için bilgisayarını kullanmam gerekiyor ama o ayar kapalı. Açayım mı, yoksa arkada mı yapayım?",
    bilgisayarAcildi: "Bilgisayarı kullanmayı açtım, yapıyorum.",
    arkadaYapiyorum: "Tamam, arkada yapıyorum.",
    arkadaOlmaz: "Bunu programlarına dokunmadan yapamıyorum.",
    vazgecildi: "Tamam, vazgeçtim.",
    bilgisayarAcilmadi: "Ayarı açamadım, ayarlardan bakman gerekiyor.",
    tarayicida: (ad) => `Tamam, siteleri ${ad} ile açarım.`,
    suAnki: (ad, caba) => `Şu an ${ad}${caba ? `, çaba ${caba}` : ""}.`,
    modelOldu: (ad, caba) => `Tamam, artık ${ad}${caba ? `, çaba ${caba}` : ""}.`,
    modelYok: "Öyle bir model bulamadım.",
    modelOlmadi: "Modeli değiştiremedim.",
    modelCalisiyor: "Şu anki iş bitince değiştirebilirim. İstersen önce durdur de.",
    oYapacak: (ad) => `Tamam, bunu ${ad} yapacak.`,
    mikrofonKapandi: "Mikrofonu kapattım. Ada'daki düğmeyle açarsın.",
    hatirlatmaz: (varMiydi) =>
      varMiydi ? "Hatırlatıcıyı iptal ettim." : "Kurulu hatırlatıcı yok.",
  },
  en: {
    buyur: ["Yes?", "I'm listening.", "How can I help?", "Go ahead."],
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
    anlamadim: "Is that a yes or a no?",
    sormam: "All right, I won't ask from now on.",
    sorarim: "All right, I'll ask again.",
    aciyorum: "Opening it.",
    devam: (baslik) => `All right, we go on with “${baslik}”.`,
    yeniSohbet: "A new chat, I'm listening.",
    sohbetYok: "I found no such chat.",
    sesDuzeyi: (yuzde) => `Volume ${sayi(yuzde, "en")} percent.`,
    parlaklik: (yuzde) => `Brightness ${sayi(yuzde, "en")} percent.`,
    pil: (yuzde, sarjda) => `Battery ${sayi(yuzde, "en")} percent${sarjda ? ", plugged in" : ""}.`,
    calanYok: "Nothing is playing right now.",
    hangiSehir: "For which city?",
    neZaman: "When shall I remind you?",
    bilgisayarAcayimMi:
      "For that I have to use your computer, but that is switched off. Shall I switch it on, or do it behind the scenes?",
    bilgisayarAcildi: "I switched on using the computer, doing it now.",
    arkadaYapiyorum: "All right, I'll do it behind the scenes.",
    arkadaOlmaz: "I can't do that without your programs.",
    vazgecildi: "All right, never mind.",
    bilgisayarAcilmadi: "I couldn't switch it on; please look in the settings.",
    tarayicida: (ad) => `All right, I'll open sites in ${ad}.`,
    suAnki: (ad, caba) => `It is ${ad} now${caba ? `, with ${caba} effort` : ""}.`,
    modelOldu: (ad, caba) => `All right, it is ${ad} now${caba ? `, with ${caba} effort` : ""}.`,
    modelYok: "I found no such model.",
    modelOlmadi: "I couldn't change the model.",
    modelCalisiyor: "I can change it once this work is done. Say stop first if you like.",
    oYapacak: (ad) => `All right, ${ad} will do that.`,
    mikrofonKapandi: "The microphone is off. The button on the island switches it on.",
    hatirlatmaz: (varMiydi) => (varMiydi ? "The reminder is cancelled." : "No reminder is set."),
  },
  de: EK_DILLER.de.karsiliklar,
  fr: EK_DILLER.fr.karsiliklar,
  id: EK_DILLER.id.karsiliklar,
  ja: EK_DILLER.ja.karsiliklar,
  ko: EK_DILLER.ko.karsiliklar,
  "pt-BR": EK_DILLER["pt-BR"].karsiliklar,
  ru: EK_DILLER.ru.karsiliklar,
  zh: EK_DILLER.zh.karsiliklar,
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
  return ekDil()?.sonSoz.test(sadeEk(metin)) ?? SON_SOZLER.has(kelimeler(metin).join(" "));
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
  // At the end of whatever else is said; the ear also writes "geri çekin".
  /^(\S+ ){0,7}geri çek(il|in|ilin|ilebilirsin|ilsene|iliver)$/,
  /^(\S+ ){0,3}(sana|size) (bir şey )?(demedim|söylemedim|demiyorum|söylemiyorum)( (ki|zaten))?$/,
  /^(ben )?seninle konuşmuyorum$|^(i'm |i am |i was |i wasn't )?(not )?talking to$/,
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
  // Whatever else is said with it: they talk to somebody else now, and the work goes on.
  /(^| )(beni|bizi|sesimi|(benim )?(söylediklerimi|konuştuklarımı|dediklerimi)) (dinleme|duyma|algılama|alma)( |$)/,
];

/** Whether the microphone itself is to go off, so that nothing at all is heard any more. */
export function mikrofonKapatMi(metin: string): boolean {
  const ek = ekDil();
  if (ek) {
    return ek.mikrofonKapat.test(sadeEk(metin));
  }
  return /(^| )mikrofonu?(nu)?( kısmını)? (kapat|kapa)$|^(mute|turn off|switch off) (the |your )?mic(rophone)?$/.test(
    yalin(metin),
  );
}

/** Whether what was asked for is not wanted any more, in whatever way. */
export function vazgecMi(metin: string): boolean {
  const ek = ekDil();
  if (ek) {
    return ek.vazgec.test(sadeEk(metin));
  }
  return /^(vazgeç|vazgeçtim|iptal|iptal et|boş ?ver|bırak|cancel|cancel it|forget it|never ?mind)$/.test(
    oz(metin),
  );
}

/**
 * Whether it is sent away. That is for Phoenix itself, not for the agent: to close a program, one
 * says which.
 */
export function cekilMi(metin: string): boolean {
  const ek = ekDil();
  if (ek) {
    return ek.cekil.test(sadeEk(metin));
  }
  const soz = oz(metin);
  return CEKIL.some((kalip) => kalip.test(soz));
}

/** A sound, and no word. */
const SES = /^(ı+[kh]*ı*|h*m+|a+h*|e+h*|o+h*|u+[hm]*|ö+|ü+|ha+|he+|hı+)$/;

/** Whether that is a sound or a word that was broken off, and nothing anybody could answer. */
export function bosSozMu(metin: string): boolean {
  const soz = kelimeler(metin);
  return (
    soz.every((kelime) => SES.test(kelime)) ||
    (soz.length === 1 && /(\.\.\.|…)$/.test(metin.trim()))
  );
}

const DUR = new Set(
  [
    [
      "dur",
      "durun",
      "durdur",
      "durdurun",
      "dur dur",
      "dur dur dur",
      "bir dur",
      "hayır dur",
      "yok dur",
      "dur yapma",
    ],
    ["yapma", "yapma dur", "iptal", "iptal et", "vazgeç", "vazgeçtim", "bırak", "kes", "yeter"],
    ["hemen dur", "hemen durdur", "işi durdur", "işlemi durdur", "işlemi iptal et"],
    ["bunu durdur", "bunu iptal et", "durabilirsin", "devam etme", "gerek yok", "hayır yapma"],
    ["stop", "stop it", "stop that", "no stop", "stop stop", "cancel", "cancel it", "cancel that"],
    ["abort", "don't", "don't do it", "don't do that", "halt", "wait stop", "enough"],
  ].flat(),
);

/**
 * Whether that stops the work; asked only while there is any. "Close" is not among them: it is said
 * of a window as well.
 */
export function durMu(metin: string): boolean {
  return ekDil()?.dur.test(sadeEk(metin)) ?? DUR.has(oz(metin));
}

/** Whether it is said of the work also where a card waits for a yes or a no. */
export function isiDurdurMu(metin: string): boolean {
  const ek = ekDil();
  if (ek) {
    return ek.dur.test(sadeEk(metin)) && izinYaniti(metin) === null;
  }
  return /^(hemen )?(dur|durun|durdur|durdurun|stop)( (dur|stop|it|that))*$|^işi durdur$/.test(
    oz(metin),
  );
}

/** Said while Phoenix speaks, that is enough of its words and not of the work. */
export function yeterMi(metin: string): boolean {
  const ek = ekDil();
  if (ek) {
    return ek.sus.test(sadeEk(metin));
  }
  return /^(yeter|kes|gerek yok|enough)$/.test(oz(metin));
}

const DUR_VE = /^(?:hayır |yok )?(?:dur|durdur|stop|wait)(?:[.,!]+| )\s*(\S.*)$/i;

/** What is wished instead of the work that goes on: "stop, make it blue". */
export function durVeSonra(metin: string): string | null {
  if (ekDil()) {
    return null;
  }
  const sonra = DUR_VE.exec(metin.trim())?.[1] ?? null;
  return sonra !== null && !durMu(metin) && beklemeTuru(sonra) !== null ? sonra : null;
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
  const ek = ekDil();
  if (ek) {
    return durMu(metin) || ek.sus.test(sadeEk(metin));
  }
  const soz = oz(metin);
  return soz === "" || durMu(metin) || SUS.some((kalip) => kalip.test(soz));
}

/** Fewer words than these may be in anybody's sentence. */
const EN_AZ_KENDI = 3;

/**
 * Whether what was heard are only the words Phoenix said itself just then, in one of its last
 * sentences. "Volume thirty" may well follow its "Volume twenty": from three words on all but one in
 * three have to be the same, and a number is never misheard for another.
 */
export function kendiSozuMu(duyulan: string, soylenenler: readonly string[]): boolean {
  const soz = kelimeler(duyulan);
  return soylenenler.some((soylenen) => {
    const kendi = kelimeler(soylenen);
    const ortak = soz.filter((kelime) => kendi.includes(kelime));
    const baskasi = soz.filter((kelime) => !kendi.includes(kelime));
    return (
      soz.length >= EN_AZ_KENDI &&
      ortak.length >= soz.length * 0.7 &&
      !baskasi.some((kelime) => sayiMi(kelime))
    );
  });
}

/** The end of its sentence may still stand before what the user says; of so many words at least. */
const EN_AZ_KUYRUK = 2;

/**
 * What was heard without the words Phoenix said itself as the user began: all of them, or the last
 * of its sentence. "Bir" of "Bir bakayım." begins many a wish, and stays.
 */
export function kendiSozsuz(duyulan: string, soylenen: string): string {
  const kendi = kelimeler(soylenen);
  const sozler = duyulan.trim().split(/\s+/);
  const basinda = (kac: number) =>
    kendi
      .slice(-kac)
      .every((kelime, sira) => benzer(kelime, kelimeler(sozler[sira] ?? "")[0] ?? ""));
  for (let kac = Math.min(kendi.length, sozler.length - 1); kac > 0; kac -= 1) {
    if ((kac === kendi.length || kac >= EN_AZ_KUYRUK) && basinda(kac)) {
      return sozler.slice(kac).join(" ");
    }
  }
  return duyulan;
}

/** Whether the ear may have written one for the other: a letter more or less in a longer word. */
function benzer(bir: string, iki: string): boolean {
  if (bir === iki) {
    return true;
  }
  const [uzun, kisa] = bir.length >= iki.length ? [bir, iki] : [iki, bir];
  if (kisa.length < 5 || uzun.length - kisa.length > 1) {
    return false;
  }
  const yer = [...kisa].findIndex((harf, sira) => harf !== uzun[sira]);
  const bas = yer < 0 ? kisa.length : yer;
  return kisa.slice(uzun.length === kisa.length ? bas + 1 : bas) === uzun.slice(bas + 1);
}

const SORU =
  /(^|\s)(ne|nedir|neden|niye|niçin|nasıl|nerede|nereden|nereye|kim|kimin|kaç|kaçta|hangi|hangisi|m[ıiuü]|m[ıiuü]s[ıiuü]n|m[ıiuü]y[ıiuü]m|what|what's|why|how|where|when|who|who's|which)(\s|$)|^(is|are|do|does|did|can|could|will|was|were|has|have) /;
const BAK =
  /(^|\s)(bak|ara|araştır|bul|oku|incele|denetle|kontrol et|karşılaştır|özetle|listele|göster|say|anlat|açıkla|look|search|find|check|read|compare|summarize|list|show|tell|explain)(\s|$)/;
const YAP =
  /(^|\s)(aç|kapat|çiz|yaz|yap|et|ekle|çıkar|sil|taşı|değiştir|düzelt|düzenle|oluştur|hazırla|kur|başlat|çalıştır|kaydet|gönder|indir|yükle|kopyala|yapıştır|seç|tıkla|bas|boya|büyüt|küçült|çevir|getir|koy|ver|al|hesapla|topla|geç|git|dön|olsun)$|^(open|close|draw|write|make|do|add|remove|delete|move|change|fix|edit|create|prepare|install|start|run|save|send|download|copy|paste|select|click|press|paint|translate|put|turn|set|play|go|calculate) /;

/**
 * What fits while the user waits for that. `null` where nothing is asked for: who only says
 * something is not told that it is being looked up.
 */
export function beklemeTuru(metin: string): BeklemeTuru | null {
  const ek = ekDil();
  if (ek) {
    const soz = sadeEk(metin);
    // "Write down what time it is" is something to do: its verb comes first, or last.
    return ek.istek.test(soz) && !/[?？]\s*$/.test(metin)
      ? "yap"
      : /[?？]\s*$/.test(metin) || ek.soru.test(soz)
        ? "bak"
        : null;
  }
  const soz = yalin(metin);
  if (metin.trim().endsWith("?") || SORU.test(soz) || BAK.test(soz)) {
    return "bak";
  }
  return YAP.test(soz) ? "yap" : null;
}

/** Asked of the work that goes on: whether it is being done, and how far it is. */
const IS_NE_DURUMDA =
  /(^|\s)(bitti mi|bitiyor mu|biter|ne durumda|nasıl gidiyor|ne kadar (kaldı|sürer)|hazır mı|ne yapıyorsun|ne yaptın|neredesin|nerede kaldın|oldu mu|(yapıyor|bakıyor|çalışıyor|devam ediyor|hallediyor) mus(un|unuz)|(başladın|yaptın|bitirdin|hallettin) mı|are you (done|doing it|working|still|at it)|how far|how is it going|how's it going|is it (done|ready|finished)|what are you doing)(\s|$)/;
/** What is to be done with the work that goes on. */
const ISE_EK =
  /^(hayır|yok|öyle değil|onun yerine|bir de|ayrıca|ek olarak|ama|ve|daha|biraz|aynı|no|instead|also|and|but|more|make it)(\s|$)|(^|\s)(olsun|olmasın)$|(^|\s)(yerine|unutma|instead)(\s|$)/;
const ISTEKI = /(^|\s)(bunu|şunu|onu|buna|şuna|ona|bunun|onun|onları|it|them|its)(\s|$)/;
/** So few words without a wish of their own are only of use to whoever is at work. */
const EK_KELIME = 2;

/**
 * Whether what is said while the agent works is plainly about that work. Where it is not plain,
 * another agent looks at it, and hands it over if it is after all.
 */
export function iseEkMi(metin: string): boolean {
  if (ekDil()) {
    return beklemeTuru(metin) === null && kisaMi(sadeEk(metin));
  }
  const soz = oz(metin);
  // Whoever is at work may have no moment to answer that for minutes.
  if (IS_NE_DURUMDA.test(soz)) {
    return false;
  }
  const istek = beklemeTuru(metin);
  return (
    istek !== "bak" &&
    (ISE_EK.test(soz) || ISTEKI.test(soz) || (istek === null && soz.split(" ").length <= EK_KELIME))
  );
}

const YAPILANDAN =
  /(^|\s)(kod|dosya|klasör|test|hata|proje|program|uygulama|oyun|site|sayfa|code|file|folder|test|error|bug|app|page|game)/;

/** The same once that work is done: another wish, or what came of it, is for whoever did it. */
export function yapilaninMi(metin: string): boolean {
  return iseEkMi(metin) || beklemeTuru(metin) === "yap" || YAPILANDAN.test(oz(metin));
}

/** "Would you" and "why don't you" to it, as one asks for something in Turkish. */
const KIBAR =
  /((abilir|ebilir|ar|er|ır|ir|ur|ür|r) m[ıiuü]s[ıiuü]n(ız|iz|uz|üz)?|s[ae]n[ae]|[ıiuü]ver)$/;

/** Whether that word only goes along with what is said. */
export function yanindaMi(kelime: string): boolean {
  return YANINDA.has(kelimeler(kelime)[0] ?? "");
}

/** What was said without the words and endings that only make it kinder. */
export function yalin(metin: string): string {
  return oz(metin).replace(KIBAR, "");
}

/** What was said without the words that only go along with it. */
function oz(metin: string): string {
  return kelimeler(metin)
    .filter((kelime) => !YANINDA.has(kelime))
    .join(" ");
}

const HAYIR =
  /^(hayır|yok|yo|yoo|değil|olmaz|olmasın|asla|kalsın|bekle|beklesin|(yap|et|çalıştır|gönder|başla|kur|indir|bas|sil|ver)m[ae](sın|sin)?|reddet|reddediyorum|reddettim|(iste|et|ver|onayla|kabullen)m[iı]yor(um|uz)|istemem|istemez|onaylama|dur|dursun|durdur|vazgeç|vazgeçtim|iptal|no|not|nope|nah|never|don't|deny|denied|reject|rejected|refuse|stop|cancel|wait)$/;
const EVET =
  /^(evet|he|hı|hı-hı|hıhı|aynen|kabul|kabulüm|kabulümdür|onay|onayla|onaylıyor(um|uz)|onayladım|onaylandı|onayımdır|izin|müsaade|olur|oldu|olabilir|uygun|uygundur|tamam|tamamdır|eyvallah|yap|yapsın|yapabilirsin|yapabilir|yaparsın|bas|bassın|basabilirsin|devam|başla|başlasın|çalışsın|kur|kursun|indir|indirsin|geç|elbette|tabii|tabi|tabiki|kesinlikle|mutlaka|buyur|doğru|yes|yeah|yep|yup|allow|allowed|accept|accepted|approve|approved|okay|ok|sure|agreed|granted|absolutely|definitely|certainly|proceed|continue|press)$/;
/** What nobody says to a friend beside them by the way; without the name only this is a yes. */
const KESIN_EVET =
  /^(evet|kabul|onay|onayla|onaylıyor(um|uz)|izin|olur|tamam|tamamdır|yap|yapabilirsin|devam|elbette|tabii|tabi|yes|allow|accept|approve|approved|okay|ok|sure)$/;
/** Alone these are a yes, and beside other words nothing. */
const TEK_EVET = /^(tamam|tamamdır|peki|hadi|haydi|ok|okay)$/;
/** What stands beside a yes and makes no other wish of it. */
const EVETIN_YANINDA =
  /^(ediyor(um|uz)|ettim|et|ver|veriyor(um|uz)|verdim|veririm|edebilirsin|ben|biz|bana|benden|benim|için|gerek|gerekirse|edebilir|verebilirsin|ediver|yani|güzel|iyi|hemen|bunu|onu|bunları|onları|buna|ona|ki|ve|bir|kere|kez|öyle|göre|çalıştır|çalıştırabilirsin|gönder|gönderebilirsin|değiştir|değiştirebilirsin|and|this|that|it|do|go|ahead|i|yes|once|run|send|me|by|fine|with)$/;
/** They have a "no" in them, and are a yes. */
const HAYIRLI_EVET =
  /(^| )(sorun|sıkıntı|problem|mahsuru|sakıncası) (yok|değil)(?= |$)|(^| )(neden|niye) olmasın(?= |$)|(^| )no (problem|objections?)(?= |$)/g;
/** What stands beside a no. */
const HAYIRIN_YANINDA = /^(ama|fakat|sakın|boş|hiç|gerek|iste|but|never|now)$/;
/** Whoever begins so says no, whatever follows; up to so many words. */
const HAYIRLA_BASLAR = /^(hayır|olmaz|no|nope)$/;
const EN_UZUN_HAYIR = 6;

/**
 * Whether that gives a permission. `null` where it says neither: every word of it has to be of a
 * yes or a no, for "stop the music" and "make it blue" are other wishes. One no in it is a no.
 * `adsiz`: it was said without the name, so what only begins with a no may be for somebody else.
 */
export function izinYaniti(metin: string, adsiz = false): "allow_once" | "deny" | null {
  const ek = ekDil();
  if (ek) {
    const yanit = sadeEk(metin);
    return ek.hayir.test(yanit) ? "deny" : ek.evet.test(yanit) ? "allow_once" : null;
  }
  const soz = kelimeler(kelimeler(metin).join(" ").replace(HAYIRLI_EVET, " evet"));
  const hayirMi = soz.some((kelime) => HAYIR.test(kelime));
  const yaninda = [EVET, EVETIN_YANINDA, ...(hayirMi ? [HAYIR, HAYIRIN_YANINDA] : [])];
  const yanitMi = soz.every(
    (kelime) => yaninda.some((biri) => biri.test(kelime)) || YANINDA.has(kelime),
  );
  if (yanitMi) {
    const evetMi = soz.some((kelime) =>
      (adsiz ? [KESIN_EVET] : [EVET, TEK_EVET]).some((biri) => biri.test(kelime)),
    );
    return hayirMi ? "deny" : evetMi ? "allow_once" : null;
  }
  const basladi = !adsiz && HAYIRLA_BASLAR.test(soz[0] ?? "") && soz.length <= EN_UZUN_HAYIR;
  return basladi ? "deny" : null;
}

/** That nothing at all is to be asked, whatever stands beside it. */
const SORMA =
  /(^| )((bana |hiç |hiçbir şey |bir daha |tekrar |artık |izin |bana izin )*(sorma|sormayın|sormana gerek yok|sormanıza gerek yok|sormadan (devam et|kabul et|(yap|et|hallet|çalış|çalıştır)(?!m[ae])\S*))|(don't|do not|stop|without|no need to|never) ask(ing)?( me)?( again| anymore| any more)?)(?= |$)/;
/** Of how much a yes is said there. */
const HEPSI =
  /(^| )(hepsi(ni|ne|nin)?|tümü(nü|ne)?|tamamı(nı|na)?|her ?şeyi?|her ?şeye|(tüm|bütün) \S+|hep|her zaman|sürekli|bundan (sonra|böyle)(ki\S*)?|all|everything|always|every time|from now on|whatever)(?= |$)/;
const RIZA =
  /(^| )(kabul|kabulüm|onay\S*|izin ver\S*|izinli\S*|evet|olur|yes|accept\S*|allow\S*|approv\S*|permit\S*|ok|okay)(?= |$)/;
/** What such a yes is said of; none of it is a wish of its own. */
const RIZANIN_YANINDA =
  /^(kod|komut|izin|soru|istek|işlem|adım|şey|iş)(l[ae]r)?([ıiuü]|[ıiuü]n[ıiuü]|[ae]|ların|lerin|ini|ına|ine)?$|^(da|de|için|gelen|olan|istediğin|sorduğun|yaptığın|yapacağın|yapacakların|yaptıkların|sonra|sonrakileri|sonrakine|commands?|code|requests?|questions?|permissions?|of|them|to|from|on|the|your|for|everything|all|any)$/;
/** Whoever says more than this tells a story. */
const EN_UZUN_RIZA = 16;

/**
 * Whether the user wants no question from there on: "allow all of it", "don't ask me again".
 * `ve_is`: something else is wished along with it. Without the name (`adsiz`) only the yes itself
 * counts.
 */
export function topluOnay(metin: string, adsiz = false): "hepsi" | "ve_is" | null {
  const ek = ekDil();
  if (ek) {
    return ek.hepsineEvet.test(sadeEk(metin)) ? "hepsi" : null;
  }
  const soz = kelimeler(metin).join(" ");
  if (SORU.test(soz.replace(SORMA, "")) || soz.split(" ").length > EN_UZUN_RIZA) {
    return null;
  }
  const sormaz = SORMA.test(soz);
  const kalan = soz.replace(SORMA, " ").split(" ").filter(Boolean);
  if (kalan.some((kelime) => HAYIR.test(kelime))) {
    return null;
  }
  if (!sormaz && !(HEPSI.test(soz) && RIZA.test(soz))) {
    return null;
  }
  const fazlasi = kalan
    .join(" ")
    .replace(new RegExp(HEPSI, "g"), " ")
    .replace(new RegExp(RIZA, "g"), " ")
    .split(" ")
    .filter(Boolean)
    .some(
      (kelime) =>
        ![RIZANIN_YANINDA, EVET, EVETIN_YANINDA].some((biri) => biri.test(kelime)) &&
        !YANINDA.has(kelime),
    );
  return fazlasi ? (adsiz ? null : "ve_is") : "hepsi";
}

/** Whether the user wants to be asked again. */
export function yineSorMu(metin: string): boolean {
  const ek = ekDil();
  if (ek) {
    return ek.yineSor.test(sadeEk(metin));
  }
  return /(^| )(sormadan (yapma|etme|çalıştırma|bir şey yapma|hiçbir şey yapma)|((yine|yeniden|tekrar|önce|artık|bundan sonra|hep) )+(bana )?sor|(bana )(sor|sorarak yap)|ask me( again| first| before)?)$/.test(
    kelimeler(metin)
      .filter((kelime) => !["phoenix", "lütfen", "please"].includes(kelime))
      .join(" "),
  );
}

/** The same where the question is whether to switch something on: "open" is a yes to that. */
export function acYaniti(metin: string, adsiz = false): "allow_once" | "deny" | null {
  const soz = kelimeler(metin)
    .filter(
      (kelime) => !/^(bilgisayar|ayar|arka plan|plan)|^(computer|my|scenes|the)$/.test(kelime),
    )
    .map((kelime) =>
      /^(açma|kullanma)(yın)?$|^(arkada|arkadan|behind|background)$/.test(kelime)
        ? "no"
        : /^(aç|açın|açabilirsin|kullan|kullanın|kullanabilirsin|switch|turn|on|use)$/.test(kelime)
          ? "yes"
          : kelime,
    );
  return izinYaniti(soz.join(" "), adsiz);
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
      .map((kelime) => kelime.replace(/^ı(?=$|'|t$|t'|[fns]$)/, "i"))
  );
}
