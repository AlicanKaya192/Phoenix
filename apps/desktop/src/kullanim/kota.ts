import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { Event } from "../protokol/uretilen/Event";
import type { QuotaWindow } from "../protokol/uretilen/QuotaWindow";

/** What an agent's CLI last said about its usage, and when. */
export interface Kota {
  pencereler: QuotaWindow[];
  anMs: number;
}

/**
 * The design's states of a usage row. "bilinmiyor" is not zero: the CLI has
 * said nothing yet. "doldu" does not mean the agent stopped, since a CLI may
 * go on with extra usage.
 */
export type KullanimHali =
  "normal" | "bilinmiyor" | "eski" | "yenilendi" | "yakin" | "doldu" | "yok";

export interface PencereDurumu {
  pencere: QuotaWindow;
  /** Whole percent used; `null` when the CLI did not say. */
  yuzde: number | null;
  hal: Exclude<KullanimHali, "yok">;
}

export interface KullanimDurumu {
  hal: KullanimHali;
  /** The fullest window, the one the row names. */
  ana: PencereDurumu | null;
  /** Shortest window first. */
  pencereler: PencereDurumu[];
  anMs: number | null;
}

const YAKIN_YUZDE = 80;
const DOLU_YUZDE = 100;
/** A value older than this is drawn faded, with its age. */
export const ESKI_MS = 30 * 60_000;

/** Rounds without ever showing a window full before it is. */
function tamYuzde(kullanim: number): number {
  return kullanim >= DOLU_YUZDE ? DOLU_YUZDE : Math.min(Math.round(kullanim), DOLU_YUZDE - 1);
}

function pencereDurumu(pencere: QuotaWindow, eskiMi: boolean, simdiMs: number): PencereDurumu {
  const yuzde = pencere.utilization === null ? null : tamYuzde(pencere.utilization);
  const hal = (): PencereDurumu["hal"] => {
    if (yuzde === null) {
      return "bilinmiyor";
    }
    // Its time has come, and the CLI has not told the new value.
    if (pencere.resets_at_ms !== null && pencere.resets_at_ms <= simdiMs) {
      return "yenilendi";
    }
    if (yuzde >= DOLU_YUZDE) {
      return "doldu";
    }
    if (eskiMi) {
      return "eski";
    }
    return yuzde >= YAKIN_YUZDE ? "yakin" : "normal";
  };
  return { pencere, yuzde, hal: hal() };
}

/** Whether the agent could be used now; an untested newer version can. */
function bagliMi(rapor: Pick<AgentReport, "state">): boolean {
  return rapor.state.status === "ready" || rapor.state.status === "version_untested";
}

/**
 * The fullest window. One that still counts and is near its limit comes before
 * any whose time has passed, so an old share never hides a warning.
 */
function enDolu(pencereler: readonly PencereDurumu[]): PencereDurumu | null {
  const sira = ({ hal, yuzde }: PencereDurumu): number => {
    const dolu = yuzde ?? 0;
    return hal !== "yenilendi" && dolu >= YAKIN_YUZDE ? DOLU_YUZDE + dolu : dolu;
  };
  return pencereler
    .filter((durum) => durum.yuzde !== null)
    .reduce<PencereDurumu | null>(
      (enUst, durum) => (enUst === null || sira(durum) > sira(enUst) ? durum : enUst),
      null,
    );
}

export function kullanimDurumu(
  rapor: Pick<AgentReport, "state">,
  kota: Kota | undefined,
  simdiMs: number,
): KullanimDurumu {
  if (!bagliMi(rapor)) {
    return { hal: "yok", ana: null, pencereler: [], anMs: null };
  }
  const eskiMi = kota !== undefined && simdiMs - kota.anMs > ESKI_MS;
  const pencereler = (kota?.pencereler ?? [])
    .map((pencere) => pencereDurumu(pencere, eskiMi, simdiMs))
    .sort(
      (a, b) =>
        (a.pencere.duration_mins ?? Number.POSITIVE_INFINITY) -
        (b.pencere.duration_mins ?? Number.POSITIVE_INFINITY),
    );
  const ana = enDolu(pencereler);
  return { hal: ana?.hal ?? "bilinmiyor", ana, pencereler, anMs: ana && kota ? kota.anMs : null };
}

/**
 * The newest report of each agent: from the record the core keeps, and from
 * the events that arrived since. The account is the same in every session.
 */
export function enYeniKotalar(
  kayitli: readonly AgentQuota[],
  olaylar: ReadonlyMap<string, readonly Event[]>,
  ajani: (oturum: string) => AjanTuru | null,
): Map<AjanTuru, Kota> {
  const kotalar = new Map<AjanTuru, Kota>();
  const ekle = (ajan: AjanTuru, kota: Kota) => {
    const onceki = kotalar.get(ajan);
    if (kota.pencereler.length > 0 && (!onceki || kota.anMs >= onceki.anMs)) {
      kotalar.set(ajan, kota);
    }
  };
  for (const kota of kayitli) {
    ekle(kota.agent, { pencereler: kota.windows, anMs: kota.at_ms });
  }
  for (const [oturum, liste] of olaylar) {
    const ajan = ajani(oturum);
    if (ajan) {
      for (const olay of liste) {
        if (olay.type === "quota_updated") {
          ekle(ajan, { pencereler: olay.windows, anMs: olay.at_ms });
        }
      }
    }
  }
  return kotalar;
}
