import { gorunenAd } from "../ajanSecimi/yeniModel";
import type { AjanTuru } from "../ortak/ajanlar";
import { modelAdi } from "../ortak/modelAdi";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { rakamla } from "./sayi";
import { sade } from "./sohbetEmri";

/** What the user wants of the model they speak with; `kalan` is what else they said with it. */
export type ModelEmri =
  /** They ask which it is. */
  | { tur: "hangi" }
  /** They named one that no agent has. */
  | { tur: "yok" }
  /** `model`: `null` where only the agent was named; `caba`: `null` where nothing was said of it. */
  | {
      tur: "gec";
      ajan: AjanTuru;
      model: AgentModel | null;
      caba: string | null;
      kalan: string;
    }
  | { tur: "caba"; caba: string; kalan: string };

export type AjanModelleri = ReadonlyMap<AjanTuru, readonly AgentModel[]>;

/** The efforts of all agents, from the least on. */
const DUZEYLER = ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"];

/** The one of a model's efforts that comes closest; `null` where there is nothing to choose. */
export function uygunCaba(istenen: string, olanlar: readonly string[] | undefined): string | null {
  const uzaklik = (caba: string) => Math.abs(DUZEYLER.indexOf(caba) - DUZEYLER.indexOf(istenen));
  const [ilk, ...kalan] = olanlar ?? [];
  return ilk === undefined
    ? null
    : kalan.reduce((yakin, caba) => (uzaklik(caba) < uzaklik(yakin) ? caba : yakin), ilk);
}

/** Two words before one, for "extra high" is not "high". */
const CABA_SOZLERI: readonly [soz: string, caba: string][] = [
  ["ekstra yuksek", "xhigh"],
  ["extra high", "xhigh"],
  ["cok yuksek", "xhigh"],
  ["en yuksek", "max"],
  ["en dusuk", "minimal"],
  ["en az", "minimal"],
  ["minimal", "minimal"],
  ["dusuk", "low"],
  ["dusug", "low"],
  ["hafif", "low"],
  ["low", "low"],
  ["orta", "medium"],
  ["medium", "medium"],
  ["yuksek", "high"],
  ["yukseg", "high"],
  ["high", "high"],
  // "High" said the Turkish way, also run together with the verb behind it.
  ["hay", "high"],
  ["hai", "high"],
  ["hayyap", "high"],
  ["hygian", "high"],
  ["ayya", "high"],
  ["love", "low"],
  ["lov", "low"],
  ["log", "low"],
  ["medyum", "medium"],
  ["ekstra", "xhigh"],
  ["extra", "xhigh"],
  ["xhigh", "xhigh"],
  ["maksimum", "max"],
  ["maximum", "max"],
  ["maks", "max"],
  ["max", "max"],
  ["ultra", "ultra"],
];
const CABA = /^(?:caba|efor|effort)/;
const FIIL =
  /^(?:(?:gec|gecir|degistir|cevir|kullan|sec|ayarla|yap|don|dondur|getir)(?:[ae]lim|[aeiu]?r|s[ae]n[ae]|m[ae]k|y?[ae]bilir|[iu]n)?|gecirelim|olsun|olalim|devam|switch|change|use|set|pick|select|choose|make|turn|go|move|continue)$/;
/** What is left of "yap" and "geç" where the ear took them for the end of the word before. */
const YUTULAN = /^(?:hayyap|hygian|ayya|up)$/;
/** "Opus high" ends in nothing but this. */
const HARF = /^[ah](?:'y?[ae])?$/;
const MODEL = /^model(?:i|e|ine|ini|le|de|s)?$/;
/** They stand beside it and change nothing about it. */
const YANINDA = new Set(
  [
    ["tamam", "peki", "simdi", "hadi", "haydi", "lutfen", "artik", "phoenix", "sen", "bu", "su"],
    ["sohbet", "sohbeti", "sohbette", "sohbetin", "chat", "chati", "chatte", "ve", "ile", "bir"],
    ["olarak", "misin", "istiyorum", "surum", "surumu", "surumune", "a", "e", "ya", "ye"],
    ["an", "anda", "anki", "suanki", "suan", "mevcut", "simdiki", "buradaki", "burada", "burayi"],
    ["kullandigim", "kullandigimiz", "konustugum", "konustugumuz", "acik", "olan", "ayni"],
    ["konusma", "konusmayi", "konusmada", "sohbetimi", "sohbetimizi", "chatimi", "chatimizi"],
    ["dogrudan", "direkt", "direk", "hemen", "bana", "beni", "bizi", "bizim", "benim", "yine"],
    ["tekrar", "gecis", "et", "edelim", "eder", "edebilir", "da", "de", "baska", "ajan", "ajani"],
    ["conversation", "current", "we", "we're", "are", "using", "i'm", "am", "me", "us", "into"],
    ["directly", "right", "go", "over", "just", "agent", "want", "i"],
    ["ok", "okay", "please", "now", "can", "could", "you", "the", "to", "an", "with", "and", "in"],
    ["on", "at", "it", "its", "this", "version", "let's", "lets"],
  ].flat(),
);

/** An agent by what it is called; a chat with it goes on with the model it was last given. */
const AJANLAR: readonly [AjanTuru, readonly string[]][] = [
  ["claude", ["claude", "klod", "klot", "cloud", "cloth", "claud", "klaut", "clot"]],
  ["codex", ["codex", "gpt", "chatgpt", "chedgy", "cetri", "pt", "chachapiti"]],
  ["gemini", ["gemini", "antigravity", "cemini", "cemna", "jiminy"]],
];
/**
 * What the ear writes for a name that is said the Turkish way, and the name. An agent that is
 * handed "do it with Cloud" would look for a service.
 */
const DUYULAN: ReadonlyMap<string, string> = new Map([
  ["klod", "Claude"],
  ["klot", "Claude"],
  ["cloud", "Claude"],
  ["cloth", "Claude"],
  ["claud", "Claude"],
  ["klaut", "Claude"],
  ["clot", "Claude"],
  ["ops", "Opus"],
  ["mitos", "Mythos"],
  ["cemini", "Gemini"],
  ["cemna", "Gemini"],
  ["jiminy", "Gemini"],
  // "Çet ci pi ti" comes in two words, of which the first is no name.
  ["chedgy", ""],
  ["cetri", ""],
  ["pt", "ChatGPT"],
  ["chachapiti", "ChatGPT"],
]);
/** It is a name only next to another word of it. */
const YALNIZ_AD_DEGIL = "pt";
/** "Google Cloud" is no agent. */
const BULUT_SAHIBI = /^(?:google|oracle|alibaba|ibm|adobe|creative|sound|point|word)$/;
/** Words of a model's name that nobody says. */
const SOYLENMEZ = new Set(["default", "recommended", "preview", "latest", "context", "with"]);

const NOKTA = new Set(["nokta", "point"]);
/** What the ear puts at the end of a name, with an apostrophe or without. */
const EK = /^(?:[yns]?[aeiu]|[aeiu]y[ae]|y?l[ae]|[dt][ae]n?|[iu]?n[aeiu]n?)$/;

/** Written the way it sounds: "Kodeks" and "Hayku" are what the ear makes of these names. */
const sesiyle = (soz: string): string =>
  soz
    .replaceAll("ph", "f")
    .replaceAll("x", "ks")
    .replaceAll("w", "v")
    .replaceAll("y", "i")
    .replace(/[cq]/g, "k")
    .replace(/(.)\1+/g, "$1");

/** Whether the two differ in one letter at most. */
function yakinMi(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) {
    return false;
  }
  const ilk = [...a].findIndex((harf, yer) => harf !== b[yer]);
  if (ilk < 0) {
    return true;
  }
  const kalanA = a.slice(ilk);
  const kalanB = b.slice(ilk);
  return (
    kalanA.slice(1) === kalanB.slice(1) || kalanA.slice(1) === kalanB || kalanA === kalanB.slice(1)
  );
}

/** So long a name is known again although one letter of it was misheard. */
const UZUN_AD = 5;

/** The name that was said, with or without an ending. */
function soylenenAd(
  soz: string,
  adlar: Iterable<string>,
  /** Whether one letter of it may be misheard. */
  yaklasik = true,
): string | null {
  // The longest ending first: what goes before a "ye" is not to end in its "y".
  const bolumler = [soz];
  for (let yer = 2; yer < soz.length; yer += 1) {
    if (EK.test(soz.slice(yer))) {
      bolumler.push(soz.slice(0, yer));
    }
  }
  const hepsi = [...adlar];
  const ayni = hepsi.find((ad) => bolumler.some((bolum) => sesiyle(bolum) === sesiyle(ad)));
  const benzer = (ad: string) =>
    sesiyle(ad).length >= UZUN_AD &&
    bolumler.slice(0, 2).some((bolum) => yakinMi(sesiyle(bolum), sesiyle(ad)));
  return ayni ?? (yaklasik ? hepsi.find(benzer) : null) ?? null;
}

interface Aday {
  ajan: AjanTuru;
  model: AgentModel;
  sozler: ReadonlySet<string>;
  /** `5.6`; `null` where neither its name nor its id tells. */
  surum: string | null;
}

function adaylar(modeller: AjanModelleri): Aday[] {
  return AJANLAR.flatMap(([ajan, adlari]) =>
    (modeller.get(ajan) ?? []).map((model) => {
      const ad = gorunenAd(model);
      const harfli = sade(`${ad} ${model.id}`)
        .split(/[^a-z0-9]+/)
        .filter((soz) => /[a-z]/.test(soz) && !/^\d+m$/.test(soz) && !SOYLENMEZ.has(soz));
      const surum = /\d+(?:\.\d+)*/.exec(`${ad} ${modelAdi(model.id)}`)?.[0] ?? null;
      const duyulan = [...DUYULAN].flatMap(([soz, adi]) =>
        harfli.includes(sade(adi)) ? [soz] : [],
      );
      return { ajan, model, sozler: new Set([...harfli, ...adlari, ...duyulan]), surum };
    }),
  );
}

function sonraMi(a: string | null, b: string | null): number {
  const [birinci, ikinci] = [a, b].map((surum) => (surum ?? "0").split(".").map(Number));
  const uzunluk = Math.max(birinci?.length ?? 0, ikinci?.length ?? 0);
  for (let yer = 0; yer < uzunluk; yer += 1) {
    const fark = (ikinci?.[yer] ?? 0) - (birinci?.[yer] ?? 0);
    if (fark !== 0) {
      return fark;
    }
  }
  return 0;
}

/** Of all that go by what was said the plainest, and of these the newest. */
function secilen(
  adlar: readonly string[],
  surum: string | null,
  hepsi: readonly Aday[],
  simdiki: AjanTuru,
): Aday | null {
  const uyan = hepsi.filter(
    (aday) =>
      adlar.every((ad) => aday.sozler.has(ad)) &&
      (surum === null || aday.surum === surum || aday.surum?.startsWith(`${surum}.`)),
  );
  // Another agent begins another chat, so the one that is there goes first.
  const oncelik = (aday: Aday) => (aday.ajan === simdiki ? 0 : 1);
  const uzunluk = ({ model }: Aday) => gorunenAd(model).length;
  const [ilk] = uyan.sort(
    (a, b) =>
      oncelik(a) - oncelik(b) ||
      a.sozler.size - b.sozler.size ||
      sonraMi(a.surum, b.surum) ||
      uzunluk(a) - uzunluk(b) ||
      Number(a.model.is_default) - Number(b.model.is_default),
  );
  return ilk ?? null;
}

/** With what stands behind an apostrophe. */
const hamKelimeler = (metin: string): string[] =>
  [...metin.matchAll(/[\p{L}\p{N}]+(?:\.\p{N}+)*(?:['’]\p{L}+)?/gu)].map(([soz]) => soz);
const eksiz = (soz: string) => soz.replace(/(?<=.{2}|\d)['’]\p{L}+$/u, "");
const kelimeler = (metin: string): string[] => hamKelimeler(metin).map(eksiz);

const adHazinesi = (hepsi: readonly Aday[]) =>
  new Set([
    ...AJANLAR.flatMap(([, adlari]) => adlari),
    ...hepsi.flatMap(({ sozler }) => [...sozler]),
  ]);

/** The effort that is said at that word, and of how many words it is. */
function cabasi(sozler: readonly string[], yer: number): { caba: string; kac: number } | null {
  const soz = sade(sozler[yer] ?? "");
  const ikili = `${soz} ${sade(sozler[yer + 1] ?? "")}`;
  const bulunan = CABA_SOZLERI.find(([biri]) => {
    const bakilan = biri.includes(" ") ? ikili : soz;
    return bakilan.startsWith(biri) && /^$|^[yns]?[aeiu]$|^l[ae]$/.test(bakilan.slice(biri.length));
  });
  return bulunan ? { caba: bulunan[1], kac: bulunan[0].includes(" ") ? 2 : 1 } : null;
}

const sayisi = (ham: string): string | null => {
  const rakam = rakamla(ham.toLocaleLowerCase("tr"));
  return /^\d+(?:\.\d+)*$/.test(rakam) ? rakam : null;
};

/** Whom these names mean: an agent alone, or a model of one. */
function kimi(
  adlar: readonly string[],
  sayilar: readonly string[],
  hepsi: readonly Aday[],
  simdiki: AjanTuru,
): { ajan: AjanTuru; model: AgentModel | null } | null {
  if (adlar.every((ad) => ad === YALNIZ_AD_DEGIL)) {
    return null;
  }
  const surum = sayilar.length > 0 ? sayilar.join(".") : null;
  const ajan = AJANLAR.find(([, adlari]) => adlar.every((ad) => adlari.includes(ad)))?.[0];
  return ajan && surum === null ? { ajan, model: null } : secilen(adlar, surum, hepsi, simdiki);
}

/** `null` where it says anything else besides. */
function oku(metin: string, hepsi: readonly Aday[], simdiki: AjanTuru): ModelEmri | null {
  const sozler = kelimeler(metin);
  const hazine = adHazinesi(hepsi);
  const adlar: string[] = [];
  const sayilar: string[] = [];
  let caba: string | null = null;
  let fiil = false;
  let modelDendi = false;
  /** "Modeli Opus 5.6 …": they say which it is to be, whatever became of the verb. */
  let modeliDendi = false;
  let cabaDendi = false;
  let bilinmeyen = 0;
  for (let yer = 0; yer < sozler.length; yer += 1) {
    const ham = sozler[yer] ?? "";
    const soz = sade(ham);
    const cabadan = cabasi(sozler, yer);
    const rakam = sayisi(ham);
    if (YUTULAN.test(soz) && adlar.length > 0) {
      fiil = true;
      caba ??= cabadan?.caba ?? null;
    } else if (HARF.test(soz) && adlar.length > 0) {
      // Without an effort it is the high one anyway.
    } else if (cabadan) {
      caba = cabadan.caba;
      yer += cabadan.kac - 1;
    } else if (CABA.test(soz)) {
      cabaDendi = true;
    } else if (FIIL.test(soz)) {
      fiil = true;
    } else if (MODEL.test(soz)) {
      modelDendi = true;
      modeliDendi ||= soz === "modeli" && adlar.length === 0;
    } else if (YANINDA.has(soz)) {
      // Nothing to learn from it.
    } else if (rakam !== null) {
      sayilar.push(rakam);
    } else if (!(NOKTA.has(soz) && sayilar.length > 0)) {
      const ad = soylenenAd(soz, hazine);
      if (ad === null) {
        bilinmeyen += 1;
      } else {
        adlar.push(ad);
      }
    }
  }
  if (!fiil && !(modeliDendi && adlar.length > 0 && (caba !== null || sayilar.length > 0))) {
    return null;
  }
  if (bilinmeyen > 0) {
    // "The Zebra model" is one that is not there; "the user model" may well be in the code.
    const gecilir = /(?:^|\s)gec|switch to/.test(sade(metin));
    return modelDendi && gecilir && bilinmeyen === 1 && adlar.length === 0 ? { tur: "yok" } : null;
  }
  if (adlar.length === 0) {
    return caba !== null && cabaDendi && sayilar.length === 0
      ? { tur: "caba", caba, kalan: "" }
      : null;
  }
  const bulunan = kimi(adlar, sayilar, hepsi, simdiki);
  return bulunan
    ? { tur: "gec", ajan: bulunan.ajan, model: bulunan.model, caba, kalan: "" }
    : { tur: "yok" };
}

const HANGI: readonly RegExp[] = [
  /^(?:(?:phoenix|peki|su an|simdi|sen)[, ]+)*hangi model(?:i|le|de|sin|desin|deyiz|deyim)?(?: (?:ile|kullaniyorsun|kullaniyoruz|calisiyorsun|calisiyoruz|konusuyorum|aci(?:k(?:ti)?)?|secili|var|su an|simdi|misin))*[ .?!]*$/,
  /^(?:(?:phoenix|so|and)[, ]+)*(?:which|what) model (?:are you(?: using| on| running)?|are using|is (?:this|it|on|selected)|am i (?:using|talking to|speaking (?:to|with)))(?: now| right now)?[ .?!]*$/,
];

/** Where something else may begin: after a sentence, an "and", or the verb that ends it. */
const SINIR = /[,;:!?]|\.(?!\d)|\s(?=(?:ve|and|then|sonra)\s)|(?<=\sge[çc](?:elim|sene)?)\s/giu;
const BAGLAC = /^[\s,.:;!?]+|^(?:(?:ve|and|then|sonra)\s+)+/iu;

/** The names as the ear writes them in other letters. */
const BASKA_HARFLERLE =
  /опус|сонн?ет|хайку|джемин|кодекс|клод|オーパス|オパス|ソネット|ハイク|ジェミニ|コーデックス|クロード|오푸스|소넷|소네트|하이쿠|제미나이|코덱스|클로드|克劳德|双子座/u;

/** Whether a model or an agent is named in it at all. */
export function modelAnilirMi(metin: string, modeller: AjanModelleri): boolean {
  const hazine = adHazinesi(adaylar(modeller));
  if (BASKA_HARFLERLE.test(metin.toLowerCase())) {
    return true;
  }
  return kelimeler(metin).some((ham) => {
    const soz = sade(ham);
    return MODEL.test(soz) || (!YANINDA.has(soz) && soylenenAd(soz, hazine) !== null);
  });
}

/**
 * What an agent took for the wish for another model: it understood words that `modelEmri` did not.
 * `adi` is the name with its version and effort alone.
 */
export function anlasilanModel(adi: string, modeller: AjanModelleri, simdiki: AjanTuru): ModelEmri {
  const emir = modelEmri(`${adi.replace(/[.!?\s]+$/, "")} modeline geç`, modeller, simdiki);
  return emir?.tur === "gec" ? { ...emir, kalan: "" } : { tur: "yok" };
}

/** `null` for whatever says nothing of models. Of what was said as much as can be is about them. */
export function modelEmri(
  metin: string,
  modeller: AjanModelleri,
  simdiki: AjanTuru,
): ModelEmri | null {
  if (HANGI.some((kalip) => kalip.test(sade(metin)))) {
    return { tur: "hangi" };
  }
  const hepsi = adaylar(modeller);
  const sinirlar = [...metin.matchAll(SINIR)].map(({ index }) => index).reverse();
  for (const sinir of [metin.length, ...sinirlar]) {
    const emir = oku(metin.slice(0, sinir), hepsi, simdiki);
    if (!emir) {
      continue;
    }
    const kalan = metin.slice(sinir).replace(BAGLAC, "").replace(BAGLAC, "").trim();
    if (/^kal/i.test(kalan)) {
      // "Geç kaldım" is about being late.
      return null;
    }
    return "kalan" in emir ? { ...emir, kalan } : emir;
  }
  return null;
}

/** Whom the user named; `null`s as in `ModelEmri`. */
export interface Secilen {
  ajan: AjanTuru;
  model: AgentModel | null;
  caba: string | null;
}

/** Whom they named for a piece of work. */
export interface YapacakOlan extends Secilen {
  /** What was said, with the name written as it is. */
  metin: string;
}

/** `soz` with the name in it that the ear took for `ad`. */
function adiyla(soz: string, ad: string): string {
  const dogrusu = DUYULAN.get(ad);
  return dogrusu === undefined ? soz : dogrusu && dogrusu + soz.slice(ad.length);
}

const IS =
  "(?:yaz|kodla|programla|gelistir|olustur|hazirla|tasarla|yap|kur|duzelt|duzenle|ekle|coz|cevir|tamamla|bitir|degistir|guncelle|incele|denetle|hallet|test et|refaktor et)";
const NEZAKET =
  "(?:y?[ae]lim|s[ae]n[ae]|iver|[aeiu]?r ?mis\\w*|y?[ae]bilir ?mis\\w*|m[ae]ni isti\\w*)?";
const SONU = "(?: lutfen| bana| simdi)*[ .!?]*$";
/** "Write it with Claude." */
const YAP = new RegExp(`(?:^|\\s)${IS}${NEZAKET}${SONU}`);
/** "Have it written by Claude": the name is given the work. */
const YAPTIR = new RegExp(
  `(?:^|\\s)(?:(?:yazdir|kodlat|programlat|gelistirt|olusturt|hazirlat|tasarlat|yaptir|kurdur|duzelttir|duzenlet|eklet|cozdur|cevirt|tamamlat|bitirt|incelet|denetlet|hallettir|test ettir)${NEZAKET}|(?:isi?|isini|gorevi?|kodu?|kodlari|projeyi|bunu|sunu|onu) .*(?:ver|birak|devret)${NEZAKET}|${IS}s[iu]n)${SONU}`,
);
/** "Claude is to write it." */
const YAPSIN = new RegExp(`(?:^|\\s)${IS}s[iu]n${SONU}`);
/** What stands behind "Claude ile" where the work is about Claude, not done by it. */
const UZERINE =
  /^(?:ilgili|alakali|konus|sohbet|karsilas|arasi|baglan|calisan|calisacak|uyumlu|entegre)/;
const MAKE =
  "(?:write|code|program|build|make|create|develop|design|fix|do|add|finish|refactor|test|change|update|review)";
const MAKE_BASI = new RegExp(
  `^(?:(?:phoenix|please|now|ok|okay|can you|could you)[, ]+)*${MAKE}\\s`,
);

/** Whether the words around the name give it the work. */
function isiAlirMi(
  metin: string,
  { once, ek, sonra, sonda }: { once: string; ek: string; sonra: string; sonda: boolean },
): boolean {
  const soz = sade(metin);
  if (/^(?:have|let|get|ask|tell)$/.test(once)) {
    return new RegExp(`^(?:to )?${MAKE}\\b`).test(sonra);
  }
  if (once === "use") {
    return new RegExp(`^(?:to|for) (?:${MAKE}\\b|the|this|it)`).test(sonra);
  }
  if (/^(?:with|using|by)$/.test(once)) {
    return sonda && MAKE_BASI.test(soz);
  }
  const ile =
    /^y?l[ae]$/.test(ek) || /^(?:ile|kullanarak|model[iu]yle|modelle)(?:\s|$)/.test(sonra);
  if (ile) {
    const ardi = sonra.replace(/^(?:modeli )?(?:ile|kullanarak|model[iu]yle|modelle)\s+/, "");
    return !UZERINE.test(ardi) && (YAP.test(soz) || YAPSIN.test(soz));
  }
  if (/^y?[ae]$/.test(ek) || /^modeline\s/.test(sonra)) {
    return YAPTIR.test(soz);
  }
  return ek === "" && YAPSIN.test(soz);
}

/** Whom the user wants to do this one thing; `null` where they leave it to whom they speak with. */
export function yapacakOlan(
  metin: string,
  modeller: AjanModelleri,
  simdiki: AjanTuru,
): YapacakOlan | null {
  const hepsi = adaylar(modeller);
  const hazine = adHazinesi(hepsi);
  const hamlar = hamKelimeler(metin);
  const sozler = hamlar.map((ham) => sade(eksiz(ham)));
  // In a sentence about anything a word that is only like a name is none.
  const adi = (yer: number) => {
    const soz = sozler[yer] ?? "";
    return YANINDA.has(soz) || FIIL.test(soz) || MODEL.test(soz) || cabasi(sozler, yer)
      ? null
      : soylenenAd(soz, hazine, false);
  };
  const ilk = sozler.findIndex((_, yer) => adi(yer) !== null);
  if (ilk < 0) {
    return null;
  }
  if (BULUT_SAHIBI.test(sozler[ilk - 1] ?? "")) {
    return null;
  }
  const adlar: string[] = [];
  const sayilar: string[] = [];
  let duzgun = metin;
  let son = ilk;
  for (; son < sozler.length; son += 1) {
    const ad = adi(son);
    const rakam = sayisi(eksiz(hamlar[son] ?? ""));
    if (ad !== null) {
      adlar.push(ad);
      const ham = hamlar[son] ?? "";
      const yenisi = adiyla(ham, ad);
      duzgun = duzgun.replace(yenisi === "" ? `${ham} ` : ham, () => yenisi);
    } else if (rakam !== null) {
      sayilar.push(rakam);
    } else if (!(NOKTA.has(sozler[son] ?? "") && sayilar.length > 0)) {
      break;
    }
    // An ending closes the name: "Opus'la 3 test yaz" is about three tests.
    if (/['’]/.test(hamlar[son] ?? "")) {
      son += 1;
      break;
    }
  }
  if (sozler.some((_, yer) => yer >= son && adi(yer) !== null)) {
    // It is about both of them.
    return null;
  }
  const sonuncu = hamlar[son - 1] ?? "";
  const govde = sesiyle(adlar.at(-1) ?? "");
  const yalin = sade(sonuncu);
  const biter = [...yalin].findIndex((_, yer) => sesiyle(yalin.slice(0, yer + 1)) === govde);
  const ek = /['’](\p{L}+)$/u.exec(yalin)?.[1] ?? (biter < 0 ? "" : yalin.slice(biter + 1));
  const biri = kimi(adlar, sayilar, hepsi, simdiki);
  const baglam = {
    once: sozler[ilk - 1] ?? "",
    ek,
    sonra: sozler.slice(son).join(" "),
    sonda: son === sozler.length,
  };
  if (!biri || !isiAlirMi(metin, baglam)) {
    return null;
  }
  const cabaYeri = sozler.findIndex((_, yer) => {
    const bulunan = cabasi(sozler, yer);
    return bulunan !== null && CABA.test(sozler[yer + bulunan.kac] ?? "");
  });
  return {
    ajan: biri.ajan,
    model: biri.model,
    caba: cabaYeri < 0 ? null : (cabasi(sozler, cabaYeri)?.caba ?? null),
    metin: duzgun,
  };
}
