import { saatOku, saatYaz } from "../rutin/rutinDurumu";

const SAAT_MS = 60 * 60_000;
/** The list of days goes so far; a later one stays as the message has it. */
const SON_GUN = 30;
const AKSAM = 18 * 60;
const SABAH = 9 * 60;

export type HazirZaman = "saat" | "aksam" | "sabah" | "kota";

const gunBasi = (an: Date) => new Date(an.getFullYear(), an.getMonth(), an.getDate());

/** `dakika` minutes past midnight, so many days on, by the computer's clock. */
export function gununAni(simdi: Date, gun: number, dakika: number): number {
  return new Date(
    simdi.getFullYear(),
    simdi.getMonth(),
    simdi.getDate() + gun,
    Math.floor(dakika / 60),
    dakika % 60,
  ).getTime();
}

/** How many midnights lie between; a day the clock is changed on counts as one. */
export function gunFarki(ms: number, simdi: Date): number {
  return Math.round((gunBasi(new Date(ms)).getTime() - gunBasi(simdi).getTime()) / (24 * SAAT_MS));
}

export function gunMetni(gun: number, simdi: Date, dil: string): string {
  if (Math.abs(gun) <= 1) {
    return new Intl.RelativeTimeFormat(dil, { numeric: "auto" }).format(gun, "day");
  }
  return new Intl.DateTimeFormat(dil, { weekday: "short", day: "numeric", month: "short" }).format(
    new Date(gununAni(simdi, gun, 0)),
  );
}

export function gununSaati(ms: number): string {
  const an = new Date(ms);
  return saatYaz(an.getHours() * 60 + an.getMinutes());
}

/** `yarın 09:00`, as it stands within a sentence. */
export function anYaz(ms: number, simdi: Date, dil: string): string {
  return `${gunMetni(gunFarki(ms, simdi), simdi, dil)} ${gununSaati(ms)}`;
}

export function basHarf(metin: string, dil: string): string {
  return metin.charAt(0).toLocaleUpperCase(dil) + metin.slice(1);
}

/** The moments offered at a press, the soonest first. */
export function hazirZamanlar(
  simdi: Date,
  yenilenmeMs: number | null,
): { ad: HazirZaman; ms: number }[] {
  const adaylar: { ad: HazirZaman; ms: number }[] = [
    { ad: "saat", ms: simdi.getTime() + SAAT_MS },
    { ad: "aksam", ms: gununAni(simdi, 0, AKSAM) },
    { ad: "sabah", ms: gununAni(simdi, 1, SABAH) },
  ];
  if (yenilenmeMs !== null) {
    adaylar.push({ ad: "kota", ms: yenilenmeMs });
  }
  return adaylar.filter(({ ms }) => ms > simdi.getTime()).sort((a, b) => a.ms - b.ms);
}

/** What the fields say, or `null` where that is no moment to come. */
export function yazilanAn(gun: number, saat: string, simdi: Date): number | null {
  const dakika = saatOku(saat);
  const ms = dakika === null ? null : gununAni(simdi, gun, dakika);
  return ms !== null && ms > simdi.getTime() ? ms : null;
}

/** What the fields begin with: the message's own time, or the next full hour. */
export function ilkAlanlar(ms: number | null, simdi: Date): { gun: number; saat: string } {
  const an = ms !== null && ms > simdi.getTime() ? ms : simdi.getTime() + SAAT_MS;
  const tam = an === ms ? an : an - (an % SAAT_MS);
  return { gun: gunFarki(tam, simdi), saat: gununSaati(tam) };
}

export function gunSecenekleri(secili: number, simdi: Date, dil: string) {
  const gunler = Array.from({ length: SON_GUN + 1 }, (_, gun) => gun);
  if (!gunler.includes(secili)) {
    gunler.push(secili);
  }
  return gunler.map((gun) => ({
    deger: String(gun),
    ad: basHarf(gunMetni(gun, simdi, dil), dil),
  }));
}
