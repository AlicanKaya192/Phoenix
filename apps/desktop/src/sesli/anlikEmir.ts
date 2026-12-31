import { EK_DILLER, ekDil, sadeEk } from "./diller";
import { type HatirlatmaEmri, hatirlatmaEmri } from "./hatirlatici";
import { type Hava, type HavaSorusu, havaSorusu } from "./hava";
import { yalin } from "./karsiliklar";
import { rakamla, sayi } from "./sayi";
import type { AnaDil, SesliDil } from "./sesliAyari";
import { aramaAdresi, oradaAcilsinMi, siteAdresi } from "./siteler";
import { type Tarayici, tarayicida, tarayiciTercihi } from "./tarayici";

/** What the shell does at once; see `at_once.rs`. */
export type HemenIstek =
  | { do: Yalin }
  | { do: "loudness" | "brightness"; percent: number }
  /** Where no such program is, the site at the address is opened. */
  | { do: "folder"; which: Klasor }
  | { do: "open"; name: string; address?: string; browser?: Tarayici }
  /** Without a browser, in the one the system opens a link in. */
  | { do: "browse"; address: string; browser?: Tarayici }
  /** `date` is `null` for today, else year, month and day. */
  | { do: "weather"; place: string; language: AnaDil; date: string | null };

/** What is wished with nothing to be said beside it. */
type Yalin =
  | ("louder" | "quieter" | "mute" | "play" | "pause" | "next" | "previous")
  | ("brighter" | "dimmer" | "battery" | "show_desktop" | "lock" | "screenshot")
  | SayfaIstegi;
/** For the window that is in front. */
type SayfaIstegi =
  | ("page_down" | "page_up" | "to_top" | "to_end" | "back" | "forward" | "reload")
  | ("next_tab" | "previous_tab" | "new_tab" | "full_screen");
export const SAYFA_ISTEKLERI: ReadonlySet<HemenIstek["do"]> = new Set<SayfaIstegi>([
  ...(["page_down", "page_up", "to_top", "to_end", "back", "forward", "reload"] as const),
  ...(["next_tab", "previous_tab", "new_tab", "full_screen"] as const),
]);
/** One of the user's own folders, wherever it is. */
export type Klasor = "desktop" | "documents" | "downloads" | "music" | "pictures" | "videos";

/** What came of it. `unknown`: an agent may know better. */
export type HemenSonuc =
  | { told: "loudness" | "brightness"; percent: number }
  | { told: "battery"; percent: number; is_charging: boolean }
  | { told: "opened"; name: string }
  | ({ told: "weather" } & Hava)
  | { told: "muted" | "done" | "nothing_plays" | "unknown" };

export type AnlikEmir =
  | { tur: "saat" }
  | { tur: "tarih" }
  | { tur: "hava"; soru: HavaSorusu }
  | { tur: "hatirlatma"; emir: HatirlatmaEmri }
  /** Which browser sites are opened in from now on. */
  | { tur: "tarayici"; tarayici: Tarayici }
  | { tur: "kabuk"; istek: HemenIstek };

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

const PARLAKLIGI = "(?:ekran(?:ın)? )?(?:parlaklık|parlaklığı|parlaklığını)";
const THE_BRIGHTNESS = "(?:the )?(?:screen )?brightness";
const SAYFAYI = "(?:(?:sayfayı|sayfada|ekranı|biraz|birazcık|daha|azıcık|bir tık) )*";
const SEKME = "sekme(?:ye|yi)?(?: geç| git| aç)?";
const SAYFAYA = "sayfa(?:ya)?(?: geç| git| dön)?";
const YALIN: readonly [Yalin, RegExp][] = [
  [
    "page_down",
    kalip(
      `${SAYFAYI}aşağı(?:ya)? (?:kaydır|kay|in)|sayfayı kaydır`,
      "scroll(?: down)?(?: a bit| a little| more)?|page down",
    ),
  ],
  [
    "page_up",
    kalip(
      `${SAYFAYI}yukarı(?:ya)? (?:kaydır|kay|çık)`,
      "scroll up(?: a bit| a little| more)?|page up",
    ),
  ],
  [
    "to_end",
    kalip(
      "(?:sayfanın |en )(?:sonuna|altına|alta|aşağıya|aşağı) (?:in|git|kaydır)",
      "(?:scroll|go) to the (?:bottom|end)(?: of the page)?",
    ),
  ],
  [
    "to_top",
    kalip(
      "(?:sayfanın |en )(?:başına|üstüne|üste|yukarıya|yukarı) (?:çık|git|dön|kaydır)",
      "(?:scroll|go)(?: back)? to the (?:top|beginning)(?: of the page)?",
    ),
  ],
  [
    "next_tab",
    kalip(
      `(?:bir )?(?:sonraki|sıradaki|diğer|öteki) ${SEKME}|sekme(?:yi)? değiştir`,
      "(?:(?:go|switch) to )?(?:the )?next tab|switch (?:the )?tabs?",
    ),
  ],
  [
    "previous_tab",
    kalip(`(?:bir )?önceki ${SEKME}`, "(?:(?:go|switch) to )?(?:the )?(?:previous|last) tab"),
  ],
  ["new_tab", kalip("yeni (?:bir )?sekme(?: aç)?", "(?:open )?(?:a )?new tab")],
  [
    "back",
    kalip(
      `(?:bir )?önceki ${SAYFAYA}|(?:sayfada )?geri git`,
      "go back(?: a page| one page)?|previous page",
    ),
  ],
  [
    "forward",
    kalip(
      `(?:bir )?sonraki ${SAYFAYA}|(?:sayfada )?ileri git`,
      "go forward(?: a page| one page)?|next page",
    ),
  ],
  [
    "reload",
    kalip("sayfayı (?:yenile|tazele)", "(?:reload|refresh)(?: (?:the|this) page| the site)?"),
  ],
  [
    "full_screen",
    kalip(
      "tam ekran(?: yap| aç|a geç|dan çık)?",
      "(?:(?:go|enter|exit|leave) )?(?:full ?screen)(?: mode)?",
    ),
  ],
  [
    "show_desktop",
    kalip(
      "masaüstünü (?:göster|aç)|masaüstüne (?:dön|git|geç)",
      "(?:(?:bütün|tüm) pencereleri|her şeyi) (?:küçült|indir)",
      "show (?:me )?(?:the )?desktop|minimi[sz]e (?:everything|all(?: windows)?)",
    ),
  ],
  [
    "lock",
    kalip(
      "(?:bilgisayarı|bilgisayarımı|ekranı|ekranımı|pc'yi|pcyi) (?:kilitle|kitle)",
      "lock (?:(?:the |my |this )?(?:computer|screen|pc)|it)",
    ),
  ],
  [
    "screenshot",
    kalip(
      "(?:bir )?ekran(?:ın)? (?:görüntüsü|görüntüsünü|resmi|resmini|fotoğrafını) (?:al|çek|kaydet)",
      "(?:take |make )?(?:a )?screenshot(?: of (?:the|my) screen)?",
    ),
  ],
  [
    "brighter",
    kalip(
      `${PARLAKLIGI} ${AZICIK}(?:aç|yükselt|artır|arttır|çoğalt)|ekranı ${AZICIK}(?:aydınlat|parlat)`,
      `(?:increase|raise|turn up) ${THE_BRIGHTNESS}|turn ${THE_BRIGHTNESS} up|brightness up|brighter`,
    ),
  ],
  [
    "dimmer",
    kalip(
      `${PARLAKLIGI} ${AZICIK}(?:kıs|kız|azalt|düşür|alçalt)|ekranı ${AZICIK}(?:karart|kıs)`,
      `(?:decrease|lower|reduce|turn down) ${THE_BRIGHTNESS}|turn ${THE_BRIGHTNESS} down`,
      "brightness down|dimmer|dim the screen",
    ),
  ],
  [
    "battery",
    kalip(
      "(?:bilgisayarın )?(?:pil|pili|pilim|şarj|şarjı|şarjım|batarya)(?: durumu| seviyesi)?(?: yüzde)? (?:kaç|ne kadar|ne durumda)(?: kaldı| var)?|bilim yüzde kaç",
      "how much battery(?: do i have| is)?(?: left)?|battery(?: level| status)?",
      "what(?:'s| is) (?:my |the )?battery(?: level| status)?",
    ),
  ],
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

const KLASORLER: readonly [Klasor, string, string][] = [
  ["downloads", "indirilen(?:ler|leri|lerimi|ler klasörünü)|indirdiklerimi", "downloads"],
  ["documents", "belge(?:leri|lerimi|ler klasörünü|lerim klasörünü)", "documents"],
  [
    "pictures",
    "resim(?:leri|lerimi|ler klasörünü)|fotoğraf(?:ları|larımı|lar klasörünü)",
    "pictures|photos",
  ],
  ["videos", "video(?:ları|larımı|lar klasörünü)", "videos"],
  ["music", "müzik(?:ler)? klasörünü", "music(?= folder)"],
  ["desktop", "masaüstü klasörünü", "desktop(?= folder)"],
];
const KLASOR_AC: readonly [Klasor, RegExp][] = KLASORLER.map(([klasor, adi, name]) => [
  klasor,
  kalip(`(?:${adi}) aç`, `open (?:up )?(?:my |the )?(?:${name})(?: folder)?`),
]);

/** The last word is the one most often misheard: "yap" comes as "yaptı", "yağı" or "yavrum". */
const YUZDESI =
  "(?:yüzde |%)?(\\d{1,3})(?:'?(?:a|e|ya|ye|na|ı|i|u|ü))?(?: (?:ya(?!pma|pam)\\p{L}*|getir|ayarla?|al|çek|olsun|kıs|aç|düşür|yükselt|indir|çıkar))?";
const PARLAKLIK: readonly RegExp[] = [
  new RegExp(`^${PARLAKLIGI} ${YUZDESI}$`, "u"),
  new RegExp(`^(?:set |turn )?${THE_BRIGHTNESS} (?:to |at )?%?(\\d{1,3})%?(?: percent)?$`),
];
const YUZDE: readonly RegExp[] = [
  new RegExp(`^${SESI} ${YUZDESI}$`, "u"),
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
/** Said of a site, not of a program. */
const GIR: readonly RegExp[] = [/^(.+?)(?: sitesine)? (?:gir|git)$/, /^go to (.+)$/];

/**
 * What the user wants when that is all they want, and Phoenix can do it itself: it is done sooner
 * than an agent could be asked. `null` leaves it to the agent.
 */
export function anlikEmir(metin: string): AnlikEmir | null {
  if (ekDil()) {
    return ekEmri(metin);
  }
  const soz = yalin(metin);
  if (SAAT.some((biri) => biri.test(soz))) {
    return { tur: "saat" };
  }
  if (TARIH.some((biri) => biri.test(soz))) {
    return { tur: "tarih" };
  }
  const hava = havaSorusu(metin);
  if (hava) {
    return { tur: "hava", soru: hava };
  }
  const emir = hatirlatmaEmri(metin);
  if (emir) {
    return { tur: "hatirlatma", emir };
  }
  const tarayici = tarayiciTercihi(metin);
  if (tarayici) {
    return { tur: "tarayici", tarayici };
  }
  const istek = istegi(soz);
  return istek && { tur: "kabuk", istek };
}

/** A longer one is no name, but the beginning of more that is wished. */
const EN_UZUN_AD = 24;

/** The same in a language beside Turkish and English. */
function ekEmri(metin: string): AnlikEmir | null {
  const ek = ekDil();
  const soz = sadeEk(metin);
  const emir = ek?.emirler.find(([, kalip]) => kalip.test(soz))?.[0];
  if (emir === "saat" || emir === "tarih") {
    return { tur: emir };
  }
  if (emir) {
    return emir === "yeniSohbet" ? null : { tur: "kabuk", istek: { do: emir } };
  }
  const name = yakalanan(ek?.ac ?? [], soz);
  if (name === null || name.length > EN_UZUN_AD) {
    return null;
  }
  const address = siteAdresi(name);
  return {
    tur: "kabuk",
    istek: { do: "open", name, ...(address !== null && { address }) },
  };
}

/** The sentence before names what is not wanted, and alone it is a riddle. */
const YERINE = /kullanma[.!]?\s+(?=\S)|(?:don't|do not) use [^.!]+[.!]\s+(?=\S)/i;

/**
 * The same for several sentences: whoever says one wish right after the other is heard as one.
 * `null` as soon as one of them is for the agent, for it may need the others to understand it.
 */
export function anlikEmirler(metin: string): { emir: AnlikEmir; soz: string }[] | null {
  const tarayici = YERINE.test(metin) ? tarayiciTercihi(metin) : null;
  if (tarayici) {
    return [{ emir: { tur: "tarayici", tarayici }, soz: metin }];
  }
  const sozler = metin.split(/(?<=[.!?…])\s+|(?<=[。！？])/).filter(Boolean);
  const emirler = sozler.flatMap((soz) => {
    const emir = anlikEmir(soz);
    return emir ? [{ emir, soz }] : [];
  });
  return emirler.length > 0 && emirler.length === sozler.length ? emirler : null;
}

/** So many are said in one breath; what is still to be opened may go on: "open Paint and draw". */
const SURER = new Set<HemenIstek["do"]>(["open", "browse"]);

/** Whether nothing can follow that: it is whole, and done sooner without waiting for more. */
export function bittiMi(metin: string): boolean {
  const emirler = anlikEmirler(metin);
  return (
    emirler?.every(
      ({ emir }) =>
        emir.tur === "saat" ||
        emir.tur === "tarih" ||
        (emir.tur === "kabuk" && !SURER.has(emir.istek.do)),
    ) ?? false
  );
}

function istegi(soz: string): HemenIstek | null {
  const yalin = YALIN.find(([, biri]) => biri.test(soz));
  if (yalin) {
    return { do: yalin[0] };
  }
  const klasor = KLASOR_AC.find(([, biri]) => biri.test(soz));
  if (klasor) {
    return { do: "folder", which: klasor[0] };
  }
  const derece = DERECELER.find(([, biri]) => biri.test(soz));
  if (derece) {
    return { do: "loudness", percent: derece[0] };
  }
  const rakamli = rakamla(soz);
  for (const [istek, kaliplar] of [
    ["loudness", YUZDE] as const,
    ["brightness", PARLAKLIK] as const,
  ]) {
    const yuzde = yakalanan(kaliplar, rakamli);
    if (yuzde !== null) {
      return Number(yuzde) <= 100 ? { do: istek, percent: Number(yuzde) } : null;
    }
  }
  if (oradaAcilsinMi(soz)) {
    return null;
  }
  const icinde = tarayicida(soz);
  const orada = icinde && istegi(icinde.kalan);
  if (icinde && orada && "address" in orada && orada.address) {
    return { do: "browse", address: orada.address, browser: icinde.tarayici };
  }
  const aranan = aramaAdresi(soz) ?? siteAdresi(yakalanan(GIR, soz) ?? "");
  if (aranan !== null) {
    return { do: "browse", address: aranan };
  }
  const ad = yakalanan(AC, soz);
  if (ad === null || AD_DEGIL.test(ad)) {
    return null;
  }
  const address = siteAdresi(ad.replace(/ sitesini$/, ""));
  return { do: "open", name: ad, ...(address !== null && { address }) };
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

/** The time or the day, as the user's language writes it. */
export function saatYazisi(tur: "saat" | "tarih", an: Date, dil: string): string {
  const gorunen: Intl.DateTimeFormatOptions =
    tur === "saat" ? { timeStyle: "short" } : { dateStyle: "full" };
  return new Intl.DateTimeFormat(dil, gorunen).format(an);
}

export function saatSozu(an: Date, dil: SesliDil): string {
  if (dil !== "tr" && dil !== "en") {
    return EK_DILLER[dil].saat(saatYazisi("saat", an, dil));
  }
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
  if (dil !== "tr" && dil !== "en") {
    return EK_DILLER[dil].tarih(saatYazisi("tarih", an, dil));
  }
  const kaci = sayi(an.getDate(), dil);
  return dil === "tr" ? `Bugün ${kaci} ${ay}, ${gun}.` : `Today is ${gun}, ${ay} ${kaci}.`;
}
