import { describe, expect, it } from "vitest";
import { adaIcerigi } from "../ada/adaIcerigi";
import { sohbetDurumu } from "../durum/sohbet";
import { bekleyenKartlar } from "../oda/ekip";
import { ajanSatirlari } from "../oda/odaDurumu";
import type { Event } from "../protokol/uretilen/Event";
import type { EventKind } from "../protokol/uretilen/EventKind";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { sesOlayi } from "../sesler/sesOlayi";
import { oturumHali } from "../yanYana/oturumHali";
import type { Onaysiz, Plan } from "./planDurumu";

const OTURUM = "oturum-1";

function kayit(...turler: EventKind[]): Event[] {
  return turler.map((tur, sira) => ({
    seq: sira + 1,
    session_id: OTURUM,
    at_ms: 1_000 * (sira + 1),
    ...tur,
  }));
}

const satir = (text: string, yol: string, mark: PlanLine["mark"]): PlanLine => ({
  text,
  paths: [yol],
  mark,
});

const BASLA: EventKind[] = [
  {
    type: "session_started",
    agent: "claude",
    agent_session_id: "a",
    model: null,
    cli_version: null,
    cwd: "C:\\kod\\odyssey",
  },
  { type: "plan_gate_changed", on: true },
  { type: "user_message", text: "Önce planı göster." },
];

const oner = (kimlik: string, lines: PlanLine[], note: string | null = null): EventKind => ({
  type: "plan_proposed",
  request_id: kimlik,
  fingerprint: `iz-${kimlik}`,
  note,
  lines,
});

const sonuclandir = (
  kimlik: string,
  approved: boolean,
  source: "desktop" | "timeout" | "plan" = "desktop",
): EventKind => ({
  type: "plan_resolved",
  request_id: kimlik,
  approved,
  source,
  digest: approved ? "[]" : null,
});

const ILK = oner("p1", [satir("Bir", "a.py", "new"), satir("İki", "app/", "new")]);
const DEGISEN = oner(
  "p2",
  [
    satir("Bir", "a.py", "finished"),
    satir("Göç", "goc.py", "added"),
    satir("İki", "app/", "removed"),
  ],
  "Eski kayıtlar eksik.",
);

const reddedilen = (arac: string, girdi: object): EventKind[] => [
  { type: "tool_started", tool_use_id: "t1", tool: arac, input: girdi as never },
  {
    type: "permission_requested",
    request_id: "r1",
    fingerprint: "",
    tool_use_id: "t1",
    tool: arac,
    input: girdi as never,
    risk: "normal",
  },
  { type: "permission_resolved", request_id: "r1", decision: "deny", source: "plan" },
];

function parcalar(olaylar: Event[]) {
  return sohbetDurumu(olaylar).ogeler.flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []));
}

const planlar = (olaylar: Event[]) =>
  parcalar(olaylar).filter((parca): parca is Plan => parca.tur === "plan");

describe("the plan in the chat", () => {
  it("follows the gate and the plan", () => {
    const hal = (...turler: EventKind[]) => sohbetDurumu(kayit(...turler)).plan;

    expect(hal()).toBe("yok");
    expect(hal(...BASLA)).toBe("isteniyor");
    expect(hal({ type: "plan_gate_changed", on: true, follows: "asil" })).toBe("izliyor");
    expect(hal(...BASLA, ILK)).toBe("bekliyor");
    expect(hal(...BASLA, ILK, sonuclandir("p1", true))).toBe("onayli");
    expect(hal(...BASLA, ILK, sonuclandir("p1", true), DEGISEN)).toBe("yeniden");
    expect(hal(...BASLA, ILK, sonuclandir("p1", false))).toBe("isteniyor");
    // The answer to a plan that was replaced says nothing of the one that waits.
    expect(hal(...BASLA, ILK, DEGISEN, sonuclandir("p1", false, "plan"))).toBe("bekliyor");
    const kapanan: EventKind = { type: "plan_gate_changed", on: false };
    expect(hal(...BASLA, ILK, kapanan, sonuclandir("p1", false, "plan"))).toBe("yok");
  });

  it("puts a line where a plan was approved, and keeps it for the next card", () => {
    const olaylar = kayit(...BASLA, ILK, sonuclandir("p1", true), DEGISEN);
    const { ogeler } = sohbetDurumu(olaylar);

    expect(ogeler.map((oge) => oge.tur)).toEqual(["kullanici", "ajan", "planOnayi", "ajan"]);
    expect(ogeler[2]).toMatchObject({ adim: 2, anMs: 5_000 });
    const [ilk, yeni] = planlar(olaylar);
    expect(ilk).toMatchObject({ onay: true, onceki: null });
    expect(yeni?.onay).toBeNull();
    expect(yeni?.not).toBe("Eski kayıtlar eksik.");
    expect(yeni?.onceki?.anMs).toBe(5_000);
    expect(yeni?.onceki?.satirlar.map(({ text }) => text)).toEqual(["Bir", "İki"]);
  });

  it("marks a finished step on its card and says so once", () => {
    const olaylar = kayit(...BASLA, ILK, sonuclandir("p1", true), {
      type: "plan_step_finished",
      request_id: "p1",
      step: 1,
    });

    expect(planlar(olaylar)[0]?.satirlar.map(({ mark }) => mark)).toEqual(["finished", "new"]);
    expect(parcalar(olaylar).at(-1)).toEqual({ tur: "bitenAdim", adim: 1, metin: "Bir" });
  });

  it("shows a refused call in place of its tool, with the step that names the file", () => {
    const adim = (arac: string, girdi: object) => {
      const hepsi = parcalar(kayit(...BASLA, ILK, ...reddedilen(arac, girdi)));
      expect(hepsi.some((parca) => parca.tur === "araclar")).toBe(false);
      return hepsi.filter((parca): parca is Onaysiz => parca.tur === "onaysiz").at(-1)?.adim;
    };

    expect(adim("Write", { file_path: "C:\\Kod\\Odyssey\\a.py" })).toBe(1);
    expect(adim("Write", { file_path: "app/ders/konum.py" })).toBe(2);
    expect(adim("fileChange", { changes: [{ path: "a.py" }] })).toBe(1);
    expect(adim("Write", { file_path: "baska.py" })).toBeNull();
    expect(adim("Bash", { command: "pytest" })).toBeNull();
  });

  it("does not count the plan's own tools as tools the agent used", () => {
    const olaylar = kayit(...BASLA, {
      type: "tool_started",
      tool_use_id: "t9",
      tool: "mcp__phoenix__propose_plan",
      input: {},
    });

    expect(parcalar(olaylar)).toEqual([]);
  });
});

describe("a plan that waits is a card that waits", () => {
  const BEKLEYEN = kayit(...BASLA, ILK);
  const BITEN = kayit(...BASLA, ILK, sonuclandir("p1", false, "timeout"));
  const OZET: SessionSummary = {
    session_id: OTURUM,
    title: "Geri tuşu",
    cwd: "C:\\kod\\odyssey",
    agent: "claude",
    started_at_ms: 1,
    last_event_at_ms: 1,
    running: true,
  };

  it("in the tabs, the control room and its panel", () => {
    expect(oturumHali(BEKLEYEN, true)).toBe("onay");
    expect(oturumHali(BITEN, true)).toBe("calisiyor");
    const satirlari = (olaylar: Event[]) => ajanSatirlari([OZET], new Map([[OTURUM, olaylar]]));
    expect(satirlari(BEKLEYEN)[0]?.durum).toBe("izin");
    expect(satirlari(BITEN)[0]?.durum).toBe("calisiyor");
    expect(bekleyenKartlar(BEKLEYEN, "claude").map(({ tur }) => tur)).toEqual(["plan"]);
    expect(bekleyenKartlar(BITEN, "claude")).toEqual([]);
  });

  it("on the island and in the sounds", () => {
    const ayar = { neZaman: "her" as const, komut: true };
    const ada = (olaylar: Event[]) =>
      adaIcerigi([OZET], new Map([[OTURUM, olaylar]]), 5_000, ayar).tur;
    expect(ada(BEKLEYEN)).toBe("cevap");
    expect(ada(BITEN)).not.toBe("cevap");
    expect(BEKLEYEN.map(sesOlayi)).toContain("onay");
  });
});
