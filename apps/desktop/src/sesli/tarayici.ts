import { yalin } from "./karsiliklar";

/** The browsers the shell can be told to open a site in; see `at_once.rs`. */
export type Tarayici = "brave" | "chrome" | "edge" | "firefox" | "opera" | "vivaldi";

export const TARAYICI_ADI: Record<Tarayici, string> = {
  brave: "Brave",
  chrome: "Chrome",
  edge: "Edge",
  firefox: "Firefox",
  opera: "Opera",
  vivaldi: "Vivaldi",
};

/** As the ear may write them. */
const DUYULAN: readonly [Tarayici, string][] = [
  ["brave", "brave|breyv|brev"],
  ["chrome", "google chrome|chrome|krom"],
  ["edge", "microsoft edge|edge"],
  ["firefox", "firefox"],
  ["opera", "opera"],
  ["vivaldi", "vivaldi"],
];
const ADI = `(?<ad>${DUYULAN.map(([, adlar]) => adlar).join("|")})`;
const EKI = "(?:'?(?:[yn]?[ıiuüae]|[dt][ae]n?))?";

const TERCIH: readonly RegExp[] = [
  new RegExp(
    `^(?:.{1,40} kullanma )?(?:(?:bundan sonra|hep|her zaman|sadece|yalnızca) )*${ADI}${EKI}(?: tarayıcı(?:sını|yı|sı)?)? kullan$`,
  ),
  new RegExp(
    `^(?:(?:don't|do not) use .{1,40}? )?(?:(?:always|only) )?use (?:the )?${ADI}(?: browser)?(?: (?:from on|always|instead))?$`,
  ),
];
const ICINDE: readonly RegExp[] = [
  new RegExp(
    `^${ADI}${EKI}(?: tarayıcı(?:sını|sında|sından|sıyla|sı|yı))?(?: (?:kullanarak|ile|üzerinden))? (?<kalan>.+)$`,
  ),
  new RegExp(`^(?<kalan>.+) (?:in|with|on|using) ${ADI}(?: browser)?$`),
];

function bul(kaliplar: readonly RegExp[], soz: string) {
  const { ad = "", kalan = "" } =
    kaliplar.map((kalip) => kalip.exec(soz)?.groups).find(Boolean) ?? {};
  const tarayici = DUYULAN.find(([, adlar]) => adlar.split("|").includes(ad))?.[0];
  return tarayici && { tarayici, kalan };
}

/** Which browser the user wants from now on; `null` where that is not what they say. */
export function tarayiciTercihi(metin: string): Tarayici | null {
  return bul(TERCIH, yalin(metin))?.tarayici ?? null;
}

/** What is wished in one browser, and in which; `null` where none is named. */
export function tarayicida(soz: string): { tarayici: Tarayici; kalan: string } | null {
  return bul(ICINDE, soz) ?? null;
}

const KAYIT = "phoenix.sesli.tarayici";

/** `null` is the one the system opens a link in. */
export function kayitliTarayici(): Tarayici | null {
  try {
    const kayitli = localStorage.getItem(KAYIT);
    return DUYULAN.find(([tarayici]) => tarayici === kayitli)?.[0] ?? null;
  } catch {
    return null;
  }
}

export function tarayiciyiKaydet(tarayici: Tarayici): void {
  try {
    localStorage.setItem(KAYIT, tarayici);
  } catch {
    // Without storage it is asked for again the next time.
  }
}
