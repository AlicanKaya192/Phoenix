import { ekDil, sadeEk } from "./diller";

/** Which chat the user wants to speak in from now on, and what else they said with it. */
export type SohbetEmri =
  | { tur: "yeni"; kalan: string }
  /** `null` is the one that is open in the window. */
  | { tur: "devam"; ad: string | null; kalan: string };

const HARFLER: Record<string, string> = {
  ı: "i",
  i̇: "i",
  ş: "s",
  ğ: "g",
  ü: "u",
  ö: "o",
  ç: "c",
  â: "a",
  î: "i",
};

/** Letter by letter, so that a place in it is the same place in `metin`. */
export function sade(metin: string): string {
  return [...metin]
    .map((harf) => {
      const kucuk = harf.toLowerCase();
      const yeni = HARFLER[kucuk] ?? kucuk;
      return yeni.length === harf.length ? yeni : harf;
    })
    .join("");
}

const BASI = "^(?:(?:tamam|peki|simdi|phoenix|okay|ok|please|now)[, ]+)*";
const SOHBET = "(?:sohbet|chat|konusma|proje)";
const DEVAM =
  "(?:devam (?:et(?:mek istiyorum|sene|elim)?|edelim|edece\\w*|edice\\w*|ederiz|edebilir(?:iz| misin)?|eder misin)|surdur(?:elim)?|gec(?:elim)?|don(?:elim)?)";
const SONRA = "(?=$|[\\s,.!?:;])";
const CHAT = "(?:chat|project|conversation)";
const GO_ON = "(?:continue|go on|carry on|resume|go back)(?: with| in| on| to)?";

const YENI: readonly RegExp[] = [
  `(?:yeni|baska|farkli) (?:bir )?(?:sohbet|chat|konusma)(?:e|te|de|ta|da)?(?: (?:ac(?:alim)?|baslat(?:alim)?|gec(?:elim)?|basla(?:yalim)?))?`,
  "(?:(?:start|open|begin) )?a? ?new (?:chat|conversation)",
].map((kalip) => new RegExp(`${BASI}${kalip}${SONRA}`));
/** All of it is for the agent: it says what the project is to be. */
const YENI_PROJE = new RegExp(`${BASI}(?:yeni|baska|farkli|(?:a )?new) (?:bir )?proje`);
const ACIK_OLAN: readonly RegExp[] = [
  `(?:su|bu|acik(?: olan)?|ekrandaki|secili) ${SOHBET}\\w* ${DEVAM}`,
  `${GO_ON} (?:this|that|the open) ${CHAT}`,
].map((kalip) => new RegExp(`${BASI}${kalip}${SONRA}`));
const ADIYLA: readonly RegExp[] = [
  `(.+?)(?: (?:adli|isimli|olan))? ${SOHBET}\\w* ${DEVAM}`,
  `${GO_ON} (?:the )?(.+?) ${CHAT}`,
].map((kalip) => new RegExp(`${BASI}${kalip}${SONRA}`));

/** `null` for whatever says nothing of chats. */
export function sohbetEmri(metin: string): SohbetEmri | null {
  const ek = ekDil();
  if (ek) {
    const soz = sadeEk(metin);
    const yeniMi = ek.emirler.some(([emir, kalip]) => emir === "yeniSohbet" && kalip.test(soz));
    return yeniMi ? { tur: "yeni", kalan: "" } : null;
  }
  const soz = sade(metin);
  const kalani = (bulunan: RegExpExecArray) =>
    metin.slice(bulunan[0].length).replace(/^[\s,.:;!?]+(?:(?:ve|and)\s+)?/i, "");
  const bul = (kaliplar: readonly RegExp[]) => {
    for (const kalip of kaliplar) {
      const bulunan = kalip.exec(soz);
      if (bulunan) {
        return bulunan;
      }
    }
    return null;
  };
  if (YENI_PROJE.test(soz)) {
    return { tur: "yeni", kalan: metin };
  }
  const yeni = bul(YENI);
  if (yeni) {
    return { tur: "yeni", kalan: kalani(yeni) };
  }
  const acik = bul(ACIK_OLAN);
  if (acik) {
    return { tur: "devam", ad: null, kalan: kalani(acik) };
  }
  const adiyla = bul(ADIYLA);
  return adiyla && { tur: "devam", ad: adiyla[1] ?? null, kalan: kalani(adiyla) };
}

/** What is made with code; "programı hazırla" may well be about a week. */
const URUN =
  "(?:(?:web |internet )?site(?:si)?|uygulama(?:si)?|oyun|yazilim|sistem|bot|api|eklenti(?:si)?)";
/** "Oyunu yap" is said of the one that is there, "yılan oyunu yap" is not. */
const ADLI_URUN = "\\S+ (?:oyunu|yazilimi|sistemi|botu)";
const KIBARCA =
  "(?:y?[ae]lim|s[ae]n[ae]|iver|[aeiu]?r ?misin|y?[ae]bilir ?misin|m[ae]ni isti\\w*)?";
const YAPIM = `(?:kodla|programla|gelistir|olustur|hazirla|tasarla|yap|yaz|kur)${KIBARCA}${SONRA}`;
const YAZIM = `(?:kodla|yaz|gelistir)${KIBARCA}${SONRA}`;
const PROJE_ISI: readonly RegExp[] = [
  new RegExp(`(?:^|\\s)(?:${URUN}|${ADLI_URUN}) ${YAPIM}`),
  new RegExp(`(?:^|\\s)(?:program|script)i? ${YAZIM}`),
  /\b(?:build|make|create|code|write|develop|program)(?: me| us)? (?:a|an|another) (?:[\w-]+ ){0,4}?(?:app|application|(?:web ?)?site|web ?page|game|bot|api|tool|system|extension|script|program)(?=$|[,.!?]| (?:that|for|with|where|which|in|using|to|like|and|called|about)\b)/,
];
/** It is said of one that is there. */
const VAR_OLAN = new RegExp(`(?:^|\\s)(?:bu|su|o) (?:\\S+ )?(?:${URUN}|${ADLI_URUN})`);
const PROJESINDE: readonly RegExp[] = [
  new RegExp(`${BASI}(?!(?:bu|su|o) )(.{2,40}?) projesi(?:nde|ne|nin|ni)?${SONRA}`),
  new RegExp(`${BASI}(?:in|for) (?:the |my )?(?!this |that )(.{2,40}?) project${SONRA}`),
];

/**
 * Whether what was said is a project's work, which has a chat of its own: `ad` is what the user
 * calls the project, `null` where a new one is to be made.
 */
export function projeIstegi(metin: string): { ad: string | null } | null {
  const soz = sade(metin);
  for (const kalip of PROJESINDE) {
    const ad = kalip.exec(soz)?.[1];
    if (ad) {
      return { ad };
    }
  }
  const yapilir = PROJE_ISI.some((kalip) => kalip.test(soz)) && !VAR_OLAN.test(soz);
  return yapilir ? { ad: null } : null;
}

/** Words that name no chat. */
const BOS = new Set(["bir", "bu", "su", "the", "ve", "ile", "icin", "en", "son", "sonki", "last"]);
/** So much of what was said has to be found again. */
const YETER = 0.5;

interface Aday {
  title: string;
  /** The folder of its project; empty for a chat without one. */
  proje: string;
  last_event_at_ms: number;
}

/** The chat that was meant by `ad`; of several the one that was used last. */
export function adiyla<T extends Aday>(ad: string, adaylar: readonly T[]): T | null {
  const sozler = kelimeler(ad).filter((soz) => !BOS.has(soz));
  const siralı = [...adaylar].sort((a, b) => b.last_event_at_ms - a.last_event_at_ms);
  if (sozler.length === 0) {
    return siralı[0] ?? null;
  }
  const puan = ({ title, proje }: T) => {
    const adi = kelimeler(`${title} ${proje}`);
    // Endings change with what is said of a name: "Odyssey'den" is Odyssey.
    const benzer = (soz: string) =>
      adi.some(
        (biri) =>
          biri === soz ||
          (biri.length > 3 && soz.startsWith(biri)) ||
          (soz.length > 3 && biri.startsWith(soz)),
      );
    return sozler.filter(benzer).length / sozler.length;
  };
  const enIyi = Math.max(0, ...siralı.map(puan));
  return enIyi >= YETER ? (siralı.find((aday) => puan(aday) === enIyi) ?? null) : null;
}

function kelimeler(metin: string): string[] {
  return sade(metin)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}
