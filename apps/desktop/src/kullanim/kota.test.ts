import { describe, expect, it } from "vitest";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { Event } from "../protokol/uretilen/Event";
import type { QuotaWindow } from "../protokol/uretilen/QuotaWindow";
import { enYeniKotalar, kullanimDurumu } from "./kota";

const SIMDI = Date.UTC(2026, 11, 22, 12, 0);
const DAKIKA = 60_000;
const HAZIR: AgentReport = { agent: "claude", state: { status: "ready" }, version: "2.1.332" };

function pencere(kullanim: number | null, ek: Partial<QuotaWindow> = {}): QuotaWindow {
  return {
    name: "five_hour",
    utilization: kullanim,
    resets_at_ms: SIMDI + 60 * DAKIKA,
    duration_mins: 300,
    ...ek,
  };
}

const HAFTALIK = { name: "seven_day", duration_mins: 10_080 };

function hal(pencereler: QuotaWindow[], yasMs = 0) {
  return kullanimDurumu(HAZIR, { pencereler, anMs: SIMDI - yasMs }, SIMDI).hal;
}

describe("a usage row", () => {
  it("tells an unused window from one the CLI said nothing about", () => {
    expect(hal([pencere(0)])).toBe("normal");
    expect(hal([pencere(null)])).toBe("bilinmiyor");
    expect(kullanimDurumu(HAZIR, undefined, SIMDI).hal).toBe("bilinmiyor");
  });

  it("warns from 80 percent and is full only at 100", () => {
    expect(hal([pencere(79.4)])).toBe("normal");
    expect(hal([pencere(80)])).toBe("yakin");
    expect(hal([pencere(99.7)])).toBe("yakin");
    expect(hal([pencere(100)])).toBe("doldu");
    expect(
      kullanimDurumu(HAZIR, { pencereler: [pencere(99.7)], anMs: SIMDI }, SIMDI).ana?.yuzde,
    ).toBe(99);
  });

  it("fades a value older than thirty minutes, but a full window stays full", () => {
    expect(hal([pencere(45)], 30 * DAKIKA)).toBe("normal");
    expect(hal([pencere(45)], 31 * DAKIKA)).toBe("eski");
    expect(hal([pencere(100)], 31 * DAKIKA)).toBe("doldu");
  });

  it("no longer shows the old share once the window's time has come", () => {
    expect(hal([pencere(100, { resets_at_ms: SIMDI })])).toBe("yenilendi");
    expect(hal([pencere(100, { resets_at_ms: null })])).toBe("doldu");
  });

  it("names the fullest window and lists the shortest first", () => {
    const durum = kullanimDurumu(
      HAZIR,
      { pencereler: [pencere(60, HAFTALIK), pencere(31)], anMs: SIMDI },
      SIMDI,
    );

    expect(durum.ana?.pencere.name).toBe("seven_day");
    expect(durum.pencereler.map((p) => p.pencere.name)).toEqual(["five_hour", "seven_day"]);
  });

  it("does not let a window whose time has passed hide a warning", () => {
    const gecmis = pencere(100, { resets_at_ms: SIMDI });

    expect(hal([gecmis, pencere(85, HAFTALIK)])).toBe("yakin");
    expect(hal([gecmis, pencere(100, HAFTALIK)])).toBe("doldu");
    expect(hal([gecmis, pencere(31, HAFTALIK)])).toBe("yenilendi");
  });

  it("shows no usage for an agent that cannot be used, even if one is on record", () => {
    const cikmis: AgentReport = { ...HAZIR, state: { status: "login_required" } };

    expect(kullanimDurumu(cikmis, { pencereler: [pencere(45)], anMs: SIMDI }, SIMDI)).toEqual({
      hal: "yok",
      ana: null,
      pencereler: [],
      anMs: null,
    });
  });
});

describe("the newest quota", () => {
  const olay = (at_ms: number, windows: QuotaWindow[]): Event => ({
    seq: at_ms,
    session_id: "s-1",
    at_ms,
    type: "quota_updated",
    windows,
  });

  it("comes from the record until a session reports a newer one", () => {
    const kayitli = [{ agent: "claude" as const, windows: [pencere(20)], at_ms: 10 }];
    const eski = new Map([["s-1", [olay(5, [pencere(90)])]]]);
    const yeni = new Map([["s-1", [olay(5, [pencere(90)]), olay(15, [pencere(25)])]]]);

    expect(enYeniKotalar(kayitli, eski, () => "claude").get("claude")?.anMs).toBe(10);
    expect(enYeniKotalar(kayitli, yeni, () => "claude").get("claude")).toEqual({
      pencereler: [pencere(25)],
      anMs: 15,
    });
  });

  it("is kept for each agent, and passes over a report that names no window", () => {
    const olaylar = new Map([
      ["s-1", [olay(15, [pencere(25)]), olay(16, [])]],
      ["s-2", [olay(17, [pencere(70)])]],
      ["s-3", [olay(18, [pencere(99)])]],
    ]);
    const ajanlar: Record<string, "claude" | "codex"> = { "s-1": "claude", "s-2": "codex" };

    const kotalar = enYeniKotalar([], olaylar, (oturum) => ajanlar[oturum] ?? null);

    expect([...kotalar].map(([ajan, kota]) => [ajan, kota.anMs])).toEqual([
      ["claude", 15],
      ["codex", 17],
    ]);
  });
});
