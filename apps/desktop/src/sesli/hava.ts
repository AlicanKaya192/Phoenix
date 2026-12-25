import { sayi } from "./sayi";
import type { SesliDil } from "./sesliAyari";
import { sade } from "./sohbetEmri";

/** A day as it is said: so many from today, the next one of that name, or a date. */
export type Gun = number | { haftaninGunu: number } | { gun: number; ay: number };

export interface HavaSorusu {
  /** `null` where the user named no place. */
  yer: string | null;
  gun: Gun;
  /** They asked whether it rains or snows. */
  yagis: boolean;
}

/** What the shell learned of it; see `weather.rs`. */
export interface Hava {
  place: string;
  /** Only for today. */
  now: { degrees: number; code: number } | null;
  low: number;
  high: number;
  code: number;
  rain: number | null;
}

const kume = (...satirlar: string[]) => new Set(satirlar.flatMap((satir) => satir.split(" ")));

/** One of these has to be there, or it is no question about the weather. */
const HAVA = kume(
  "hava havasi havalar sicaklik sicakligi yagmur yagmurlu yagacak yagiyor yagar",
  "weather forecast temperature rain raining rainy snow snowing snowy",
);
const YAGIS = kume(
  "yagmur yagmurlu kar karli yagacak yagiyor yagar yagis yagisli",
  "rain raining rainy snow snowing snowy",
);
/** All that may stand beside; with any other word it is a wish for the agent. */
const YANINDA = kume(
  "durumu nasil nasilmis ne nedir kac derece olacak olucak olur oluyor var mi mu bekleniyor tahmini",
  "soguk sicak gunesli ruzgarli bulutlu kapali acik disarida burada icin su an anda suan simdi acaba",
  "soyle soyler soylesene soyleyebilir misin bak bakar bana gun gunu peki tamam phoenix lutfen ya bir",
  "what what's whats is it the like how how's hows will be going to gonna in at for on of right now",
  "currently outside there any cold hot warm sunny cloudy windy tell me please degrees does do",
  "look today's tomorrow's okay ok and can you check about",
);
/** It would be taken for a place where it begins the sentence. */
const YER_DEGIL = kume(
  "hafta haftaya haftanin haftalik gelecek gecen onumuzdeki dun saat aksam sabah gece ogle ogleden",
  "next last week weekend yesterday monthly weekly hourly orada nerede hangi neden niye google",
);
const GUNLER = new Map<string, number>([
  ...["bugun", "bugunku", "today", "tonight"].map((soz) => [soz, 0] as const),
  ...["yarin", "yarinki", "tomorrow"].map((soz) => [soz, 1] as const),
]);
const HAFTANIN_GUNLERI: readonly string[][] = [
  ["pazar", "sunday"],
  ["pazartesi", "monday"],
  ["sali", "tuesday"],
  ["carsamba", "wednesday"],
  ["persembe", "thursday"],
  ["cuma", "friday"],
  ["cumartesi", "saturday"],
];
const AYLAR: readonly string[][] = [
  ["ocak", "january"],
  ["subat", "february"],
  ["mart", "march"],
  ["nisan", "april"],
  ["mayis", "may"],
  ["haziran", "june"],
  ["temmuz", "july"],
  ["agustos", "august"],
  ["eylul", "september"],
  ["ekim", "october"],
  ["kasim", "november"],
  ["aralik", "december"],
];
/** The provinces of Turkey: the ear may write "muşta" for "Muş'ta". */
const ILLER = [
  "Adana Adıyaman Afyonkarahisar Ağrı Aksaray Amasya Ankara Antalya Ardahan Artvin Aydın",
  "Balıkesir Bartın Batman Bayburt Bilecik Bingöl Bitlis Bolu Burdur Bursa Çanakkale",
  "Çankırı Çorum Denizli Diyarbakır Düzce Edirne Elazığ Erzincan Erzurum Eskişehir",
  "Gaziantep Giresun Gümüşhane Hakkari Hatay Iğdır Isparta İstanbul İzmir Kahramanmaraş",
  "Karabük Karaman Kars Kastamonu Kayseri Kırıkkale Kırklareli Kırşehir Kilis Kocaeli Konya",
  "Kütahya Malatya Manisa Mardin Mersin Muğla Muş Nevşehir Niğde Ordu Osmaniye Rize Sakarya",
  "Samsun Siirt Sinop Sivas Şanlıurfa Şırnak Tekirdağ Tokat Trabzon Tunceli Uşak Van Yalova",
  "Yozgat Zonguldak",
].flatMap((satir) => satir.split(" "));
/** How each is written, by its letters alone, with what people call three of them. */
const BILINEN = new Map([
  ...ILLER.map((il) => [sade(il), il] as const),
  ["antep", "Gaziantep"],
  ["urfa", "Şanlıurfa"],
  ["maras", "Kahramanmaraş"],
] as const);
/** What Turkish puts to the end of a town that something is asked about. */
const EK = /^(?:'?(?:[dt][ae](?:ki)?|n?[iu]n|y[ae]|[ae]))?$/;

/** The town that word stands for, whatever its letters and endings; `ekli` with one of these. */
function bilinen(soz: string): { ad: string; ekli: boolean } | null {
  for (const [yalin, ad] of BILINEN) {
    if (soz.startsWith(yalin) && EK.test(soz.slice(yalin.length))) {
      return { ad, ekli: soz !== yalin };
    }
  }
  return null;
}
const EN_UZUN_YER = 3;

interface Okunan {
  yer: string | null;
  gun: Gun | null;
  yagis: boolean;
  havadan: boolean;
  /** It is said as one goes on: "and in Izmir?" */
  surdurur: boolean;
}

/** `null` as soon as a word is in it that has nothing to do with the weather. */
function oku(metin: string): Okunan | null {
  const kelimeler = metin
    .replaceAll("’", "'")
    .split(/[\s,]+/)
    .map((ham) => ham.replace(/[.!?…:;]+$/, ""))
    .filter(Boolean)
    .map((ham) => ({ ham, soz: sade(ham), koku: sade(ham).replace(/'.*$/, "") }));
  const yerler: number[] = [];
  let gun: Gun | null = null;
  let [yagis, havadan, ekli] = [false, false, false];
  for (let i = 0; i < kelimeler.length; i++) {
    const { ham, soz, koku } = kelimeler[i] as (typeof kelimeler)[number];
    const sonraki = kelimeler[i + 1];
    const kacinci = Number(koku.replace(/(?:st|nd|rd|th)$/, ""));
    const ayi = (biri = "") => AYLAR.findIndex((adlar) => adlar.includes(biri));
    const haftada = HAFTANIN_GUNLERI.findIndex((adlar) => adlar.includes(koku));
    if (/^(?:obur|ertesi)$/.test(koku) && /^gun(?:u|ku)?$/.test(sonraki?.koku ?? "")) {
      gun = 2;
      i += 1;
    } else if (GUNLER.has(koku)) {
      gun = GUNLER.get(koku) ?? null;
    } else if (haftada >= 0) {
      gun = { haftaninGunu: haftada };
    } else if (kacinci >= 1 && kacinci <= 31 && ayi(sonraki?.koku) >= 0) {
      gun = { gun: kacinci, ay: ayi(sonraki?.koku) };
      i += 1;
    } else if (ayi(koku) >= 0 && /^\d{1,2}(?:st|nd|rd|th)?$/.test(sonraki?.koku ?? "")) {
      gun = { gun: Number.parseInt(sonraki?.koku ?? "", 10), ay: ayi(koku) };
      i += 1;
    } else if (HAVA.has(soz) || YAGIS.has(soz)) {
      havadan ||= HAVA.has(soz);
      yagis ||= YAGIS.has(soz);
    } else if (YER_DEGIL.has(koku)) {
      return null;
    } else if (bilinen(soz)) {
      const il = bilinen(soz);
      kelimeler[i] = { ham: il?.ad ?? ham, soz, koku };
      ekli ||= il?.ekli ?? false;
      yerler.push(i);
    } else if (!YANINDA.has(soz)) {
      // A name has a capital letter, or an ending that Turkish sets off.
      if (ham[0] === ham[0]?.toLocaleLowerCase("tr") && !soz.includes("'")) {
        return null;
      }
      yerler.push(i);
    }
  }
  const [ilk = 0] = yerler;
  if (yerler.length > EN_UZUN_YER || yerler.some((biri, sira) => biri !== ilk + sira)) {
    return null;
  }
  const adi = yerler.map((i) => kelimeler[i]?.ham ?? "").join(" ");
  const yer = adi.replace(/'[^' ]*$/, "");
  const surdurur =
    ekli || adi !== yer || /^(?:ya|peki|and|what about|how about)\b/.test(sade(metin));
  return {
    yer: yer === "" ? null : yer,
    gun,
    yagis,
    havadan,
    surdurur,
  };
}

/** What the user wants to know of the weather, where that is all they want. */
export function havaSorusu(metin: string): HavaSorusu | null {
  const okunan = oku(metin);
  if (!okunan?.havadan) {
    return null;
  }
  const { yer, gun, yagis } = okunan;
  return { yer, gun: gun ?? 0, yagis };
}

/** The same asked for another place or day; `soruldu`: Phoenix asked for the place. */
export function havaEki(metin: string, once: HavaSorusu, soruldu: boolean): HavaSorusu | null {
  const okunan = oku(metin);
  if (!okunan) {
    return null;
  }
  const { yer, gun, yagis, surdurur } = okunan;
  const ekMi = gun !== null || (yer !== null && (soruldu || surdurur));
  return ekMi ? { yer: yer ?? once.yer, gun: gun ?? once.gun, yagis: yagis || once.yagis } : null;
}

/** So many days are known ahead. */
const EN_UZAK = 15;

/** How many days from now that is; `null` where nobody knows the weather yet, or any more. */
export function kacGunSonra(gun: Gun, an: Date): number | null {
  const farki = (yil: number, ay: number, gunu: number) =>
    Math.round(
      (Date.UTC(yil, ay, gunu) - Date.UTC(an.getFullYear(), an.getMonth(), an.getDate())) /
        86_400_000,
    );
  let fark: number;
  if (typeof gun === "number") {
    fark = gun;
  } else if ("haftaninGunu" in gun) {
    fark = (gun.haftaninGunu - an.getDay() + 7) % 7;
  } else {
    const buYil = farki(an.getFullYear(), gun.ay, gun.gun);
    fark = buYil < 0 ? farki(an.getFullYear() + 1, gun.ay, gun.gun) : buYil;
  }
  return fark <= EN_UZAK ? fark : null;
}

/** That day as the shell takes it, `null` for today. */
export function gunun(an: Date, sonra: number): string | null {
  const iki = (kac: number) => String(kac).padStart(2, "0");
  const o = new Date(an.getFullYear(), an.getMonth(), an.getDate() + sonra);
  return sonra === 0 ? null : `${o.getFullYear()}-${iki(o.getMonth() + 1)}-${iki(o.getDate())}`;
}

/** By the numbers of the World Meteorological Organization, up to and with each. */
const DURUMLAR: readonly [number, Record<SesliDil, string>][] = [
  [0, { tr: "açık", en: "clear" }],
  [1, { tr: "az bulutlu", en: "mostly clear" }],
  [2, { tr: "parçalı bulutlu", en: "partly cloudy" }],
  [3, { tr: "kapalı", en: "overcast" }],
  [48, { tr: "sisli", en: "foggy" }],
  [57, { tr: "çiseleyen yağmurlu", en: "drizzle" }],
  [67, { tr: "yağmurlu", en: "rain" }],
  [77, { tr: "karlı", en: "snow" }],
  [82, { tr: "sağanak yağışlı", en: "showers" }],
  [86, { tr: "yoğun kar yağışlı", en: "snow showers" }],
  [99, { tr: "gök gürültülü fırtınalı", en: "thunderstorms" }],
];
const durum = (kod: number, dil: SesliDil) =>
  DURUMLAR.find(([enCok]) => kod <= enCok)?.[1][dil] ?? "";

/** From here on it rains or snows. */
const YAGISLI = 51;
/** Less than that is not worth a word, unless it was asked for. */
const ANILAN_YAGIS = 20;

/** "Ankara'da", "İzmir'de", "Muş'ta": as the last vowel and the last letter want it. */
export function yerinde(ad: string): string {
  const soz = ad.toLocaleLowerCase("tr");
  const kalin = /[aıouâ][^aıoueiöüâî]*$/.test(soz);
  return `${ad}'${/[fstkçşhp]$/.test(soz) ? "t" : "d"}${kalin ? "a" : "e"}`;
}

/** The answer in one breath; `yaziyla` spells its numbers, as they are said. */
export function havaSozu(
  { place, now, low, high, code, rain }: Hava,
  { yagis, sonra, an }: { yagis: boolean; sonra: number; an: Date },
  dil: SesliDil,
  yaziyla: boolean,
): string {
  const kac = (n: number) => {
    const eksi = n < 0 ? (yaziyla ? (dil === "tr" ? "eksi " : "minus ") : "-") : "";
    return `${eksi}${yaziyla ? sayi(Math.abs(n), dil) : Math.abs(n)}`;
  };
  const o = new Date(an.getFullYear(), an.getMonth(), an.getDate() + sonra);
  const adi = (secenek: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(dil, secenek).format(o);
  // The two do not always agree; then only the likelihood is told.
  const celisir = code >= YAGISLI && rain !== null && rain < ANILAN_YAGIS;
  const durumu = celisir ? "" : `, ${durum(code, dil)}`;
  const ihtimal = rain !== null && (yagis || rain >= ANILAN_YAGIS) ? rain : null;
  if (dil === "tr") {
    const arasi = low === high ? `${kac(low)} derece` : `${kac(low)} ile ${kac(high)} derece arası`;
    const yagar = ihtimal === null ? "" : `, yağış ihtimali yüzde ${kac(ihtimal)}`;
    const gunu = `${arasi}${durumu}${yagar}.`;
    if (now) {
      return `${yerinde(place)} şu an ${kac(now.degrees)} derece, ${durum(now.code, dil)}. Bugün ${gunu}`;
    }
    const gun =
      ["bugün", "yarın"][sonra] ??
      `${kac(o.getDate())} ${adi({ month: "long" })} ${adi({ weekday: "long" })}`;
    return `${yerinde(place)} ${gun} ${gunu}`;
  }
  const arasi =
    low === high ? `${kac(low)} degrees` : `between ${kac(low)} and ${kac(high)} degrees`;
  const yagar = ihtimal === null ? "" : `, ${kac(ihtimal)} percent chance of rain`;
  const gunu = `${arasi}${durumu}${yagar}.`;
  if (now) {
    return `In ${place} it's ${kac(now.degrees)} degrees now, ${durum(now.code, dil)}. Today ${gunu}`;
  }
  const gun =
    ["today", "tomorrow"][sonra] ??
    `on ${adi({ weekday: "long" })}, ${adi({ month: "long" })} ${kac(o.getDate())}`;
  return `In ${place} ${gun} ${gunu}`;
}

const SEHIR_KAYDI = "phoenix.sesli.sehir";

/** The place that was asked for last; kept on this computer alone. */
export function kayitliSehir(): string | null {
  try {
    return localStorage.getItem(SEHIR_KAYDI);
  } catch {
    return null;
  }
}

export function sehriKaydet(ad: string): void {
  try {
    localStorage.setItem(SEHIR_KAYDI, ad);
  } catch {
    // Without storage the place is asked for the next time.
  }
}
