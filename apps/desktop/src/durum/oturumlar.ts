import type { SessionSummary } from "../protokol/uretilen/SessionSummary";

/** The sidebar's date groups; "eski" holds what the design's groups do not reach. */
export type TarihGrubu = "bugun" | "dun" | "son7" | "eski";

/** A session of the list and how many others it stands under. */
export interface ListedekiOturum {
  oturum: SessionSummary;
  derinlik: number;
}

export interface OturumGrubu {
  grup: TarihGrubu;
  oturumlar: ListedekiOturum[];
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

/**
 * Sessions by the day of their last event, newest first; empty groups are left out.
 * Branches and sub-chats stay under the session they came from, wherever the newest of them
 * belongs.
 */
export function oturumGruplari(oturumlar: readonly SessionSummary[], simdi: Date): OturumGrubu[] {
  const sirali = [...oturumlar].sort((a, b) => b.last_event_at_ms - a.last_event_at_ms);
  const kimlikler = new Set(sirali.map((oturum) => oturum.session_id));
  const catallar = new Map<string, SessionSummary[]>();
  const kokler: SessionSummary[] = [];
  for (const oturum of sirali) {
    const asil = altindakiAsil(oturum, kimlikler);
    if (asil === null) {
      kokler.push(oturum);
    } else {
      catallar.set(asil, [...(catallar.get(asil) ?? []), oturum]);
    }
  }
  const ailesi = (oturum: SessionSummary, derinlik = 0): ListedekiOturum[] => [
    { oturum, derinlik },
    ...(catallar.get(oturum.session_id) ?? []).flatMap((alt) => ailesi(alt, derinlik + 1)),
  ];
  const aileler = kokler
    .map((kok) => {
      const uyeler = ailesi(kok);
      return { uyeler, sonMs: Math.max(...uyeler.map((uye) => uye.oturum.last_event_at_ms)) };
    })
    .sort((a, b) => b.sonMs - a.sonMs);
  return GRUP_SIRASI.map((grup) => ({
    grup,
    oturumlar: aileler
      .filter(({ sonMs }) => grubu(new Date(sonMs), simdi) === grup)
      .flatMap(({ uyeler }) => uyeler),
  })).filter((grup) => grup.oturumlar.length > 0);
}

/** The listed session one stands under; `null` for one that stands on its own. */
function altindakiAsil(
  { under, forked_from: asil = under }: SessionSummary,
  listedekiler: ReadonlySet<string>,
): string | null {
  return asil !== undefined && listedekiler.has(asil) ? asil : null;
}
