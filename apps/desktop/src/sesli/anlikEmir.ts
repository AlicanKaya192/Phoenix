import { yalin } from "./karsiliklar";
import { rakamla, sayi } from "./sayi";
import type { SesliDil } from "./sesliAyari";

/** What the shell does at once; see `at_once.rs`. */
export type HemenIstek =
  | { do: "louder" | "quieter" | "mute" | "play" | "pause" | "next" | "previous" }
  | { do: "loudness"; percent: number }
  | { do: "open"; name: string };

/** What came of it. `unknown`: an agent may know better. */
export type HemenSonuc =
  | { told: "loudness"; percent: number }
  | { told: "opened"; name: string }
  | { told: "muted" | "done" | "nothing_plays" | "unknown" };

export type AnlikEmir = { tur: "saat" } | { tur: "tarih" } | { tur: "kabuk"; istek: HemenIstek };

const SAAT: readonly RegExp[] = [
  /^(şu an(da)? )?saat(i)? (kaç|kaç oldu|kaç şu an(da)?|söyle|söyl)$/,
  /^(what time is it|what's the time|what is the time|tell me the time)( right)?$/,
];
const TARIH: readonly RegExp[] = [
  /^(bugün )?(günlerden (ne|hangisi|hangi gün)|hangi gün|hangi gündeyiz|ayın kaçı|ayın kaçındayız|tarih (ne|kaç))$/,
  /^bugünün tarihi (ne|kaç)$/,
  /^what( day|'s the date| is the date| date)( is it)?( today)?$|^what's today's date$/,
];

const SESI = "(?:(?:bilgisayarın|müziğin|müzik) )?(?:ses|sesi|sesini)";
const AZICIK = "(?:(?:biraz|daha|çok|bir tık|birazcık) )*";
const THE_VOLUME = "(?:the )?(?:volume|sound|music|it)";
const MUZIGI = "(?:müzik|müziği|şarkı|şarkıyı|parçayı|videoyu)";
const SARKI = "(?:şarkı|parça|müzik)(?:ya|yı|yi|ye|ği|ğe|i|e|a)?";
const THE_SONG = "(?:the |this )?(?:music|song|track|video)";
const kalip = (...parcalar: string[]) => new RegExp(`^(?:${parcalar.join("|")})$`);

type Yalin = Exclude<HemenIstek["do"], "loudness" | "open">;
const YALIN: readonly [Yalin, RegExp][] = [
  [
    "louder",
    kalip(
      `${SESI} ${AZICIK}(?:aç|yükselt|artır|arttır|çoğalt)`,
      `turn (?:up ${THE_VOLUME}|${THE_VOLUME} up)|volume up|louder|make it louder|unmute`,
    ),
  ],
  [
    "quieter",
    kalip(
      `${SESI} ${AZICIK}(?:kıs|kız|azalt|düşür|alçalt)`,
      `turn (?:down ${THE_VOLUME}|${THE_VOLUME} down)|volume down|quieter|make it quieter`,
    ),
  ],
  ["mute", kalip(`${SESI} kapat|sessize al`, `mute(?: ${THE_VOLUME})?`)],
  [
    "play",
    kalip(
      "(?:müzik|müziği) (?:aç|çal|başlat|oynat|devam ettir|sürdür)",
      "(?:şarkıyı|parçayı|videoyu) (?:başlat|oynat|devam ettir|sürdür)|(?:müziğe|müzik) devam(?: et| ed)?",
      `play(?: some| the)? music|(?:resume|continue) ${THE_SONG}`,
    ),
  ],
  [
    "pause",
    kalip(
      `${MUZIGI} (?:durdur|duraklat|kapat|kes|sustur)`,
      `(?:pause|stop)(?: playing)? ${THE_SONG}|pause`,
    ),
  ],
  [
    "next",
    kalip(
      `(?:bir )?(?:sonraki|sıradaki|diğer) ${SARKI}(?: geç| çal| aç)?`,
      "(?:şarkıyı|parçayı|müziği) (?:geç|değiştir|atla)",
      "(?:play )?(?:the )?next (?:song|track|one)|skip (?:the |this )?(?:song|track)",
    ),
  ],
  [
    "previous",
    kalip(
      `(?:bir )?önceki ${SARKI}(?: geç| çal| aç| dön)?`,
      "(?:play )?(?:the )?(?:previous|last) (?:song|track|one)",
    ),
  ],
];

const YUZDE: readonly RegExp[] = [
  new RegExp(
    `^${SESI} (?:yüzde |%)?(\\d{1,3})(?:'?(?:a|e|ya|ye|na|ı|i|u|ü))?(?: (?:yap|getir|ayarla?|al|çek|olsun|kıs|aç|düşür|yükselt|indir|çıkar))?$`,
  ),
  new RegExp(`^(?:set|turn) ${THE_VOLUME} (?:to|up to|down to) %?(\\d{1,3})%?(?: percent)?$`),
  /^volume (?:to )?(\d{1,3})%?(?: percent)?$/,
];
const DERECELER: readonly [number, RegExp][] = [
  [
    100,
    kalip(`${SESI} (?:sonuna kadar aç|en yükseğe getir|fulle|full yap)`, "(?:full|max) volume"),
  ],
  [50, kalip(`${SESI} yarıya (?:indir|getir|düşür|kıs|al)`, "half volume")],
];

/** Of these words none is a program's name; the agent knows what is meant. */
const AD_DEGIL =
  /(^|\s)(bunu|şunu|onu|beni|bana|sen|bir|yeni|en|son|ve|sonra|açıp|this|that|it|a|an|new|and|then|my|up)(\s|$)/;
const AC: readonly RegExp[] = [
  /^(.+?)(?: (?:uygulamasını|programını|oyununu))? aç$/,
  /^(?:open|launch|start) (?:the )?(.+?)(?: app)?$/,
];

/**
 * What the user wants when that is all they want, and Phoenix can do it itself: it is done sooner
 * than an agent could be asked. `null` leaves it to the agent.
 */
export function anlikEmir(metin: string): AnlikEmir | null {
  const soz = yalin(metin);
  if (SAAT.some((biri) => biri.test(soz))) {
    return { tur: "saat" };
  }
  if (TARIH.some((biri) => biri.test(soz))) {
    return { tur: "tarih" };
  }
  const istek = istegi(soz);
  return istek && { tur: "kabuk", istek };
}

/**
 * The same for several sentences: whoever says one wish right after the other is heard as one.
 * `null` as soon as one of them is for the agent, for it may need the others to understand it.
 */
export function anlikEmirler(metin: string): { emir: AnlikEmir; soz: string }[] | null {
  const sozler = metin.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const emirler = sozler.flatMap((soz) => {
    const emir = anlikEmir(soz);
    return emir ? [{ emir, soz }] : [];
  });
  return emirler.length > 0 && emirler.length === sozler.length ? emirler : null;
}

function istegi(soz: string): HemenIstek | null {
  const yalin = YALIN.find(([, biri]) => biri.test(soz));
  if (yalin) {
    return { do: yalin[0] };
  }
  const derece = DERECELER.find(([, biri]) => biri.test(soz));
  if (derece) {
    return { do: "loudness", percent: derece[0] };
  }
  const yuzde = yakalanan(YUZDE, rakamla(soz));
  if (yuzde !== null) {
    return Number(yuzde) <= 100 ? { do: "loudness", percent: Number(yuzde) } : null;
  }
  const ad = yakalanan(AC, soz);
  if (ad === null || AD_DEGIL.test(ad)) {
    return null;
  }
  return { do: "open", name: ad };
}

function yakalanan(kaliplar: readonly RegExp[], soz: string): string | null {
  for (const biri of kaliplar) {
    const bulunan = biri.exec(soz)?.[1];
    if (bulunan !== undefined) {
      return bulunan;
    }
  }
  return null;
}

export function saatSozu(an: Date, dil: SesliDil): string {
  const [saat, dakika] = [an.getHours(), an.getMinutes()];
  const az = dakika > 0 && dakika < 10;
  if (dil === "tr") {
    const sonu = dakika === 0 ? "" : ` ${az ? "sıfır " : ""}${sayi(dakika, dil)}`;
    return `Saat ${sayi(saat, dil)}${sonu}.`;
  }
  const sonu = dakika === 0 ? "" : ` ${az ? "oh " : ""}${sayi(dakika, dil)}`;
  return `It's ${sayi(saat % 12 || 12, dil)}${sonu} ${saat < 12 ? "AM" : "PM"}.`;
}

export function tarihSozu(an: Date, dil: SesliDil): string {
  const adi = (secenek: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(dil, secenek).format(an);
  const [gun, ay] = [adi({ weekday: "long" }), adi({ month: "long" })];
  const kaci = sayi(an.getDate(), dil);
  return dil === "tr" ? `Bugün ${kaci} ${ay}, ${gun}.` : `Today is ${gun}, ${ay} ${kaci}.`;
}
