import type { SessionSummary } from "../protokol/uretilen/SessionSummary";

/** The sidebar's date groups; "eski" holds what the design's groups do not reach. */
export type TarihGrubu = "bugun" | "dun" | "son7" | "eski";

export interface OturumGrubu {
  grup: TarihGrubu;
  oturumlar: SessionSummary[];
}

const GRUP_SIRASI: readonly TarihGrubu[] = ["bugun", "dun", "son7", "eski"];
const GUN_MS = 86_400_000;
const HAFTA_GUN = 7;

/** Calendar days between two moments in local time; daylight saving does not shift it. */
export function gunFarki(once: Date, sonra: Date): number {
  const gun = (an: Date) => Date.UTC(an.getFullYear(), an.getMonth(), an.getDate());
  return Math.round((gun(sonra) - gun(once)) / GUN_MS);
}

function grubu(sonOlay: Date, simdi: Date): TarihGrubu {
  const fark = gunFarki(sonOlay, simdi);
  if (fark <= 0) {
    return "bugun";
  }
  if (fark === 1) {
    return "dun";
  }
  return fark <= HAFTA_GUN ? "son7" : "eski";
}

/** Sessions by the day of their last event, newest first; empty groups are left out. */
export function oturumGruplari(oturumlar: readonly SessionSummary[], simdi: Date): OturumGrubu[] {
  const sirali = [...oturumlar].sort((a, b) => b.last_event_at_ms - a.last_event_at_ms);
  return GRUP_SIRASI.map((grup) => ({
    grup,
    oturumlar: sirali.filter((oturum) => grubu(new Date(oturum.last_event_at_ms), simdi) === grup),
  })).filter((grup) => grup.oturumlar.length > 0);
}
