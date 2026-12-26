import type { Routine } from "../protokol/uretilen/Routine";
import type { RoutineListing } from "../protokol/uretilen/RoutineListing";
import type { RoutineRule } from "../protokol/uretilen/RoutineRule";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";
import type { RoutineSchedule } from "../protokol/uretilen/RoutineSchedule";
import type { RunOutcome } from "../protokol/uretilen/RunOutcome";
import type { Weekday } from "../protokol/uretilen/Weekday";
import type { RutinMetinleri } from "./metinler/tr";

export const GUNLER: readonly Weekday[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
const SAAT = 60;
const MIKRO = 1_000_000;
/** What a member may let one run use, in millionths. */
export const GOREV_SEVIYELERI = [MIKRO / 4, MIKRO, 5 * MIKRO] as const;
/** The same for a whole batch. */
export const YIGIN_SEVIYELERI = [MIKRO, 5 * MIKRO, 25 * MIKRO] as const;
/** 5 January 1970 was the first Monday. */
const ILK_PAZARTESI = 5;

/** How a result is coloured: done, for the user to look at, wrong, at work, or nothing. */
export type SonucRengi = "ok" | "wait" | "hata" | "acc" | "idle";

export const SONUC_RENGI: Record<RunOutcome, SonucRengi> = {
  waits_for_hours: "acc",
  running: "acc",
  needs_user: "wait",
  waits_for_quota: "wait",
  finished: "ok",
  failed: "hata",
  stopped: "idle",
  interrupted: "hata",
  over_limit: "hata",
  spending_lost: "hata",
  command_failed: "hata",
  recipe_not_ready: "idle",
  spending_unknown: "idle",
  agent_not_ready: "hata",
  no_repository: "hata",
  locked_by_policy: "idle",
  outside_hours: "idle",
  still_running: "idle",
  missed: "wait",
  declined: "idle",
};

/** The routines and runs that go no further without the user. */
export function bekleyenSayisi({ routines, runs }: RoutineListing): number {
  const kacan = routines.filter(({ missed }) => missed !== null).length;
  return kacan + runs.filter(({ outcome }) => outcome === "needs_user").length;
}

/** The newest of the routine's runs; the core lists the newest first. */
export function sonCalistirma(rutin: Routine, calistirmalar: readonly RoutineRun[]) {
  return calistirmalar.find(({ routine_id }) => routine_id === rutin.id) ?? null;
}

/** `540` as `09:00`. */
export function saatYaz(dakika: number): string {
  const iki = (sayi: number) => String(sayi).padStart(2, "0");
  return `${iki(Math.floor(dakika / SAAT))}:${iki(dakika % SAAT)}`;
}

/** `9:05` and `09.05` as minutes since midnight; `null` for what is no time. */
export function saatOku(metin: string): number | null {
  const eslesme = /^\s*(\d{1,2})[:.](\d{2})\s*$/.exec(metin);
  if (!eslesme) {
    return null;
  }
  const saat = Number(eslesme[1]);
  const dakika = Number(eslesme[2]);
  return saat < 24 && dakika < SAAT ? saat * SAAT + dakika : null;
}

/** `1,50` and `1.5` in millionths; `null` for what is no amount. */
export function tutarOku(metin: string): number | null {
  const duz = metin.trim().replace("$", "").trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(duz) ? Math.round(Number(duz) * MIKRO) : null;
}

export function tutarYaz(mikro: number, dil: string): string {
  return new Intl.NumberFormat(dil, { style: "currency", currency: "USD" }).format(mikro / MIKRO);
}

export function yuzdeYaz(yuzde: number, dil: string): string {
  return new Intl.NumberFormat(dil, { style: "percent" }).format(yuzde / 100);
}

/** What the field for the limit begins with. */
export function tutarAlani(mikro: number, dil: string): string {
  return new Intl.NumberFormat(dil, { minimumFractionDigits: 2, useGrouping: false }).format(
    mikro / MIKRO,
  );
}

export function gunAdi(gun: Weekday, dil: string): string {
  const an = new Date(Date.UTC(1970, 0, ILK_PAZARTESI + GUNLER.indexOf(gun)));
  return new Intl.DateTimeFormat(dil, { weekday: "short", timeZone: "UTC" }).format(an);
}

/** When a routine runs, in a few words; a crontab line stays as it is written. */
export function zamanMetni(zaman: RoutineSchedule, m: RutinMetinleri, dil: string): string {
  switch (zaman.kind) {
    case "daily":
      return m.gunluk(saatYaz(zaman.at));
    case "weekly": {
      const gunler = GUNLER.filter((gun) => zaman.days.includes(gun));
      return m.haftalik(gunler.map((gun) => gunAdi(gun, dil)).join(", "), saatYaz(zaman.at));
    }
    case "every":
      return zaman.minutes % SAAT === 0
        ? m.saatte(zaman.minutes / SAAT)
        : m.dakikada(zaman.minutes);
    case "cron":
      return zaman.expression;
  }
}

/** A moment to come, or one gone by, with its day. */
export function anMetni(ms: number, dil: string): string {
  return new Intl.DateTimeFormat(dil, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ms));
}

export function izinVerenVar(kurallar: readonly RoutineRule[]): boolean {
  return kurallar.some((kural) => kural.kind !== "command" || kural.decision === "allow");
}
