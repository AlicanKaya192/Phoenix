import { useCallback, useEffect, useRef, useState } from "react";
import { saatSozu } from "./anlikEmir";
import { yalin, yanindaMi } from "./karsiliklar";
import { rakamla, sayiMi } from "./sayi";
import type { SesliDil } from "./sesliAyari";

/** What the user is to be reminded of; `null`: only that the time has come. */
export interface Hatirlatma {
  ne: string | null;
  anMs: number;
}

type GununParcasi = "sabah" | "oglen" | "aksam" | "gece";

/** When, as it was said. */
export type Zaman =
  | { sonraMs: number }
  | { saat: number; dakika: number; parca: GununParcasi | null; yarin: boolean };

export type HatirlatmaEmri =
  | { tur: "kur"; ne: string | null; zaman: Zaman }
  /** Nobody said when. */
  | { tur: "ne_zaman"; ne: string }
  | { tur: "iptal" }
  | { tur: "hangileri" };

const SN = 1_000;
const DK = 60 * SN;
const SAAT = 60 * DK;
/** So many words at the most say when. */
const ZAMAN_KELIMESI = 9;

const SURE_TR =
  /^(?:(?:(\d+)( buçuk)?|(yarım)|(çeyrek)) saat)?(?: ?(\d+) (?:dakika|dk))?(?: ?(\d+) saniye)? (?:sonra|içinde)$/;
const SURE_EN =
  /^(?:in|for|after) (?:(half) (?:1 )?hour|(?:(\d+) hours?( and (?:1 )?half)?)?(?:(?: and)? ?(\d+) min(?:ute)?s?)?(?:(?: and)? ?(\d+) seconds?)?)$/;
const PARCALAR: Record<string, GununParcasi> = {
  sabah: "sabah",
  öğlen: "oglen",
  "öğleden sonra": "aksam",
  akşam: "aksam",
  gece: "gece",
  morning: "sabah",
  noon: "oglen",
  afternoon: "aksam",
  evening: "aksam",
  night: "gece",
  am: "sabah",
  pm: "aksam",
};
const PARCA = `(${Object.keys(PARCALAR).join("|")})`;
const SAAT_TR = new RegExp(
  `^(?:bugün |bu )?(yarın )?(?:${PARCA} )?(saat )?(\\d{1,2})(?:[: ](\\d{2})| (buçuk))?(@)?$`,
);
const SAAT_EN = new RegExp(
  `^(tomorrow )?(?:(?:in the |this )?${PARCA} )?at (\\d{1,2})(?:[: ](\\d{2}))?(?: o'clock)?(?: (?:in the |at )?${PARCA})?( tomorrow)?$`,
);

const HANGI_SORU =
  /(^|\s)(dün|dünkü|geçen|önceki|ne|neyi|nasıl|kim|kimi|hangi|nerede|kaç|what|who|where|how|when|which|yesterday)(\s|$)/;
const NESNE = "(?:hatırlat(?:ma|ıcı)|alarm|zamanlayıcı)";
const ISTEK_TR: readonly RegExp[] = [
  /^(?:(.+) )?(?:hatırlat|uyar|uyandır|haber ver)$/,
  new RegExp(`^(?:(.+ için) )?(?:bir )?${NESNE}(?:yı|ı)? (?:kur|ekle|koy|başlat|ayarla|oluştur)$`),
];
const ISTEK_EN: readonly RegExp[] = [
  /^remind me(?: ((?:to|about|that|of) .+))?$/,
  /^(?:set|start|create|add) (?:a |an |my )?(?:timer|alarm|reminder)(?: ((?:to|about) .+))?$/,
  /^wake me(?: up)?$/,
];
const UYANDIR = /(^|\s)(uyandır|wake)(\s|$)/;
const IPTAL: readonly RegExp[] = [
  new RegExp(
    `^(?:bütün |tüm |bu )*${NESNE}(?:lar)?(?:ı?m)?(?:yı|ı)? (?:iptal(?: et)?|sil|kaldır|kapat|durdur)$`,
  ),
  /^(?:cancel|stop|delete|remove|turn off) (?:the |my |all )*(?:reminder|timer|alarm)s?$/,
];
const HANGILERI: readonly RegExp[] = [
  new RegExp(`^(?:hangi |kurulu |bekleyen )*${NESNE}(?:lar)?(?:ı?m)? (?:var(?: mı)?|neler)$`),
  /^(?:what|which) (?:reminder|timer|alarm)s? (?:do i have|are (?:there|set))$/,
];
/** Something to be done, and so something to be reminded of. */
const YAPILACAK = /m[ae][ym][ıi]$|^to /;

/** The words as they were said, and the same to be compared; a point between numbers is one of time. */
function kelimeleri(metin: string): { asil: string[]; soz: string[] } {
  const asil = metin
    .replace(/(\d)[.:](\d\d)/g, "$1:$2")
    .replace(/\b([ap])\.m\b\.?/gi, "$1m")
    .replace(/[.,!?…]/g, " ")
    .replace(/’/g, "'")
    .split(/\s+/)
    .filter((kelime) => kelime !== "" && !yanindaMi(kelime));
  return { asil, soz: asil.map((kelime) => yalin(kelime)) };
}

/** The words of a time without their endings, its numbers in digits; `@` stands for "at". */
function sade(kelimeler: readonly string[]): string {
  const yalniz = kelimeler.map((kelime) => {
    const [, kok, ek] = /^(.+?)'?([dt][ae]|[yn]?[ae])$/.exec(kelime) ?? [];
    const sayidir = (biri: string) => sayiMi(biri) || /^(\d{1,2}:\d\d|buçuk)$/.test(biri);
    if (kok && ek && !sayidir(kelime) && sayidir(kok)) {
      return `${kok} @`;
    }
    const [, olcu] =
      /^(saat|dakika|dk|saniye)(?:ye|ya|e|lik|lık|lığına|liğine)$/.exec(kelime) ?? [];
    return olcu ? `${olcu} sonra` : kelime;
  });
  return rakamla(yalniz.join(" "))
    .replace(/ @(?!$)/g, "")
    .replace(/ @$/, "@")
    .replace(/(^| )an?(?= )/g, "$11");
}

function zamani(kelimeler: readonly string[]): Zaman | null {
  const soz = sade(kelimeler);
  if (soz === "yarın" || soz === "tomorrow") {
    return { saat: 9, dakika: 0, parca: "sabah", yarin: true };
  }
  const tr = SURE_TR.exec(soz);
  if (tr) {
    const [, saat, bucuk, yarim, ceyrek, dakika, saniye] = tr;
    const parcali = (bucuk || yarim ? SAAT / 2 : 0) + (ceyrek ? SAAT / 4 : 0);
    return suresi(saat, dakika, saniye, parcali);
  }
  // "A five minute timer" needs no word before it.
  const en = SURE_EN.exec(/^\d+ (?:second|minute|hour)$/.test(soz) ? `for ${soz}` : soz);
  if (en) {
    const [, yarim, saat, bucuk, dakika, saniye] = en;
    return suresi(saat, dakika, saniye, yarim || bucuk ? SAAT / 2 : 0);
  }
  const an = SAAT_TR.exec(soz);
  if (an) {
    const [, yarin, parca, saatte, saat, dakika, bucuk, eki] = an;
    return saatte || eki ? saatinde(saat, bucuk ? "30" : dakika, parca, Boolean(yarin)) : null;
  }
  const at = SAAT_EN.exec(soz);
  if (at) {
    const [, yarin, once, saat, dakika, sonra, yarinki] = at;
    return saatinde(saat, dakika, sonra ?? once, Boolean(yarin || yarinki));
  }
  return null;
}

function suresi(
  saat: string | undefined,
  dakika: string | undefined,
  saniye: string | undefined,
  parcali: number,
): Zaman | null {
  const sonraMs =
    Number(saat ?? 0) * SAAT + Number(dakika ?? 0) * DK + Number(saniye ?? 0) * SN + parcali;
  return sonraMs > 0 ? { sonraMs } : null;
}

function saatinde(
  saat: string | undefined,
  dakika: string | undefined,
  parca: string | undefined,
  yarin: boolean,
): Zaman | null {
  const [s, d] = [Number(saat), Number(dakika ?? 0)];
  return s < 24 && d < 60
    ? { saat: s, dakika: d, parca: (parca && PARCALAR[parca]) || null, yarin }
    : null;
}

/** The longest run of words that says when, and what is left without it. */
function zamaniAyir(soz: readonly string[]): { zaman: Zaman; bas: number; son: number } | null {
  for (let kac = Math.min(ZAMAN_KELIMESI, soz.length); kac > 0; kac--) {
    for (let bas = 0; bas + kac <= soz.length; bas++) {
      const zaman = zamani(soz.slice(bas, bas + kac));
      if (zaman) {
        return { zaman, bas, son: bas + kac };
      }
    }
  }
  return null;
}

/** What the words ask for: `undefined` for something else, `null` where nothing is named. */
function nesi(asil: readonly string[], soz: readonly string[]): string | null | undefined {
  const cumle = yalin(soz.join(" "));
  for (const biri of [...ISTEK_TR, ...ISTEK_EN]) {
    const bulunan = biri.exec(cumle);
    if (!bulunan) {
      continue;
    }
    const ne = bulunan[1];
    if (ne === undefined) {
      return null;
    }
    // As it was written, names and all.
    const once = cumle.slice(0, cumle.indexOf(ne)).split(" ").length - 1;
    const kelimeler = asil.slice(once, once + ne.split(" ").length);
    return kelimeler.filter((kelime) => !/^(bana|beni)$/i.test(kelime)).join(" ") || null;
  }
  return undefined;
}

/** What is wished of the reminders; `null`: it is not about them, or an agent knows it better. */
export function hatirlatmaEmri(metin: string): HatirlatmaEmri | null {
  const { asil, soz } = kelimeleri(metin);
  const cumle = yalin(soz.join(" "));
  if (IPTAL.some((biri) => biri.test(cumle))) {
    return { tur: "iptal" };
  }
  if (HANGILERI.some((biri) => biri.test(cumle))) {
    return { tur: "hangileri" };
  }
  const ayri = zamaniAyir(soz);
  const kalan = (biri: readonly string[]) =>
    ayri ? [...biri.slice(0, ayri.bas), ...biri.slice(ayri.son)] : biri;
  const ne = nesi(kalan(asil), kalan(soz));
  if (ne === undefined || (ne !== null && HANGI_SORU.test(yalin(ne)))) {
    return null;
  }
  if (!ayri) {
    return ne !== null && YAPILACAK.test(ne) ? { tur: "ne_zaman", ne } : null;
  }
  const { zaman } = ayri;
  const uyanilir = UYANDIR.test(cumle) && "saat" in zaman && zaman.parca === null;
  return { tur: "kur", ne, zaman: uyanilir ? { ...zaman, parca: "sabah" } : zaman };
}

/** The time alone, as the answer to "when?". */
export function neZamanCevabi(metin: string): Zaman | null {
  const { soz } = kelimeleri(metin);
  const ayri = zamaniAyir(soz);
  const kalan = ayri && [...soz.slice(0, ayri.bas), ...soz.slice(ayri.son)].join(" ");
  return kalan === "" || kalan === "hatırlat" ? (ayri?.zaman ?? null) : null;
}

/** An hour in the night is meant only by whoever is soon to be there. */
const GECE_YAKIN_MS = 6 * SAAT;

/** The next time that is meant; `null` where there is none. */
export function aniBul(zaman: Zaman, simdi: Date): number {
  if ("sonraMs" in zaman) {
    return simdi.getTime() + zaman.sonraMs;
  }
  const { saat, dakika, parca, yarin } = zaman;
  const gunde = (gun: number, s: number) =>
    new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate() + gun, s, dakika).getTime();
  const saatler = saatleri(saat, parca);
  const anlar = (yarin ? [1] : [0, 1])
    .flatMap((gun) => saatler.map((s) => ({ s, an: gunde(gun, s) })))
    .filter(({ an }) => an > simdi.getTime())
    .sort((bir, iki) => bir.an - iki.an);
  const uygun = anlar.find(
    ({ s, an }) => parca !== null || s >= 7 || an - simdi.getTime() <= GECE_YAKIN_MS,
  );
  return (uygun ?? anlar[0])?.an ?? gunde(1, saat);
}

function saatleri(saat: number, parca: GununParcasi | null): number[] {
  if (saat > 12 || saat === 0) {
    return [saat];
  }
  const [once, sonra] = [saat % 12, (saat % 12) + 12];
  switch (parca) {
    case "sabah":
      return [once];
    case "oglen":
    case "aksam":
      return [parca === "oglen" && saat > 9 && saat < 12 ? once : sonra];
    case "gece":
      return [saat >= 6 && saat < 12 ? sonra : once];
    default:
      return [once, sonra];
  }
}

const buyuk = (soz: string, dil: SesliDil) => soz.charAt(0).toLocaleUpperCase(dil) + soz.slice(1);
/** Nearer than this, the hour says nothing. */
const HEMEN_MS = 2 * DK;

/** `Yarın saat dokuz.`, or with the digits one reads. */
function anSozu(anMs: number, simdi: Date, dil: SesliDil, yaziyla: boolean): string {
  const an = new Date(anMs);
  const saat = yaziyla
    ? saatSozu(an, dil).replace(/^(Saat|It's) |\.$/g, "")
    : new Intl.DateTimeFormat(dil, { timeStyle: "short" }).format(an);
  const yarin = an.getDate() !== simdi.getDate();
  if (dil === "tr") {
    return `${yarin ? "Yarın saat" : "Saat"} ${saat}.`;
  }
  return `It's for ${yarin ? "tomorrow, " : ""}${saat}.`;
}

/** Said once it is set, with the time that was understood. */
export function kurulduSozu(
  { ne, anMs }: Hatirlatma,
  simdi: Date,
  dil: SesliDil,
  yaziyla: boolean,
): string {
  const tamam =
    dil === "tr"
      ? `Tamam, ${ne === null ? "haber vereceğim" : "hatırlatacağım"}.`
      : `All right, I'll ${ne === null ? "tell you" : "remind you"}.`;
  return anMs - simdi.getTime() < HEMEN_MS
    ? tamam
    : `${tamam} ${anSozu(anMs, simdi, dil, yaziyla)}`;
}

const SENIN: Record<string, string> = { my: "your", me: "you", i: "you", myself: "yourself" };

/** Said when the time has come. */
export function geldiSozu(ne: string | null, dil: SesliDil): string {
  if (dil === "tr") {
    return ne === null
      ? "Süre doldu."
      : `${buyuk(ne, dil)} hatırlatmamı istemiştin.`.replace(/(m[ae])m([ıi])(?= hat)/, "$1n$2");
  }
  const senin = ne?.replace(/\b(my|me|i|myself)\b/gi, (soz) => SENIN[soz.toLowerCase()] ?? soz);
  return senin === undefined ? "Time's up." : `You wanted me to remind you ${senin}.`;
}

/** Which are set, the next one first. */
export function hangileriSozu(
  kurulular: readonly Hatirlatma[],
  simdi: Date,
  dil: SesliDil,
  yaziyla: boolean,
): string {
  const [ilk] = kurulular;
  if (!ilk) {
    return dil === "tr" ? "Kurulu hatırlatıcı yok." : "No reminder is set.";
  }
  const an = anSozu(ilk.anMs, simdi, dil, yaziyla);
  const sayisi = kurulular.length;
  if (dil === "tr") {
    return `${sayisi === 1 ? "Bir hatırlatıcı" : `${sayisi} hatırlatıcı`} var. ${an}`;
  }
  return `${sayisi === 1 ? "One reminder is" : `${sayisi} reminders are`} set. ${an}`;
}

const KAYIT = "phoenix.sesli.hatirlatmalar";
/** A computer that slept does not let the time go on; so often it is looked at anew. */
const BAKMA_MS = DK;

function kayitlilar(): Hatirlatma[] {
  try {
    const kayit: unknown = JSON.parse(localStorage.getItem(KAYIT) ?? "[]");
    return (Array.isArray(kayit) ? kayit : []).filter(
      (biri): biri is Hatirlatma =>
        typeof biri?.anMs === "number" && (biri.ne === null || typeof biri.ne === "string"),
    );
  } catch {
    return [];
  }
}

/** Keeps the reminders on this computer, and tells each when its time has come. */
export function useHatirlatici(simdi: () => number, onGeldi: (biri: Hatirlatma) => void) {
  const [hepsi, setHepsi] = useState(kayitlilar);
  const guncel = useRef(hepsi);
  const gelince = useRef(onGeldi);
  useEffect(() => {
    gelince.current = onGeldi;
  });
  const yaz = useCallback((yeni: Hatirlatma[]) => {
    guncel.current = yeni;
    localStorage.setItem(KAYIT, JSON.stringify(yeni));
    setHepsi(yeni);
  }, []);
  const ilkMs = hepsi[0]?.anMs ?? null;
  useEffect(() => {
    if (ilkMs === null) {
      return;
    }
    const bak = () => {
      const an = simdi();
      const gelenler = guncel.current.filter(({ anMs }) => anMs <= an);
      if (gelenler.length > 0) {
        yaz(guncel.current.filter(({ anMs }) => anMs > an));
        for (const biri of gelenler) {
          gelince.current(biri);
        }
      }
    };
    const zaman = setTimeout(bak, Math.max(0, ilkMs - simdi()));
    const arada = setInterval(bak, BAKMA_MS);
    return () => {
      clearTimeout(zaman);
      clearInterval(arada);
    };
  }, [ilkMs, simdi, yaz]);
  return {
    kur: (biri: Hatirlatma) =>
      yaz([...guncel.current, biri].sort((bir, iki) => bir.anMs - iki.anMs)),
    /** How many there were. */
    iptal: () => {
      const { length } = guncel.current;
      if (length > 0) {
        yaz([]);
      }
      return length;
    },
    kurulular: (): readonly Hatirlatma[] => guncel.current,
  };
}
