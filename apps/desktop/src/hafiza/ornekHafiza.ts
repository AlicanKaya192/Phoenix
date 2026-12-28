import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { MemoryActor } from "../protokol/uretilen/MemoryActor";
import type { MemoryEntry } from "../protokol/uretilen/MemoryEntry";
import type { MemoryListing } from "../protokol/uretilen/MemoryListing";

// The memories of the design's frames (v5f.py `hafiza_liste`, `hafiza_denetim`), also read by tests.

const an = (gun: number, saat: number, dakika: number, saniye = 0) =>
  new Date(2026, 11, gun, saat, dakika, saniye).getTime();

export const SIMDI = new Date(2026, 11, 17, 15, 4);
export const PROJE = "C:\\kod\\Odyssey";
export const DIGER_PROJE = "C:\\kod\\Phoenix";
const OTURUM = "Geri tuşu derse dönerken konumu kaybediyor";

const PLANLAYICI: MemoryActor = { agent: "claude", name: "Planlayıcı" };
const BELGECI: MemoryActor = { agent: "gemini", name: "Belgeci" };
const UYGULAYICI: MemoryActor = { agent: "codex", name: "Uygulayıcı" };

const MODEL: Record<AgentKind, string | null> = {
  claude: "claude-opus-5-5",
  codex: "gpt-5-codex",
  gemini: null,
  plugin: null,
  local: null,
};

function kayit(
  id: string,
  text: string,
  { agent, name }: MemoryActor,
  proposed_at_ms: number,
  ek: Partial<MemoryEntry> = {},
): MemoryEntry {
  return {
    id,
    text,
    state: "kept",
    fingerprint: `iz-${id}`,
    origin: {
      agent,
      name,
      model: MODEL[agent],
      source: {
        kind: "session",
        session_id: "s-1",
        message: { seq: 7, at_ms: proposed_at_ms - 1000 },
      },
    },
    session_title: OTURUM,
    proposed_at_ms,
    kept_at_ms: proposed_at_ms + 60_000,
    stands_for: [],
    ...ek,
  };
}

export const ONERI = kayit(
  "m-1",
  "kaydirma alanı None gelebilir; okurken 0 say.",
  PLANLAYICI,
  an(17, 14, 53, 44),
  { state: "waiting", kept_at_ms: null },
);
export const KONUM = kayit(
  "m-2",
  "Konum adım, satır ve kaydırma üçlüsüyle saklanır.",
  PLANLAYICI,
  an(17, 14, 54),
);
export const TESTLER = kayit(
  "m-3",
  "Testler pytest -q ile çalışır; birleştirmeden önce geçmeli.",
  UYGULAYICI,
  an(12, 11, 20),
);

export const LISTE: MemoryListing = {
  settings: {
    on: true,
    merge_on: false,
    merge_agent: "claude",
    merge_model: "sonnet",
    merge_limit_cents: 50,
    past_sessions: false,
    keeps_unasked: false,
    keeps_secrets: false,
    across_projects: false,
    deletes_merged: false,
  },
  projects: [
    { folder: PROJE, waiting: 1, kept: 4 },
    { folder: DIGER_PROJE, waiting: 0, kept: 2 },
  ],
  project: PROJE,
  entries: [
    ONERI,
    KONUM,
    kayit("m-4", "CHANGELOG girdileri Türkçe ve tek cümle.", BELGECI, an(16, 17, 5)),
    TESTLER,
    kayit("m-5", "Ders oynatıcısının durumu app/ders/durum.py içinde.", PLANLAYICI, an(10, 9, 40)),
  ],
  log: [
    { seq: 6, at_ms: an(17, 14, 55), act: "saved", id: KONUM.id },
    { seq: 5, at_ms: an(17, 14, 54), act: "not_written", by: BELGECI, reason: "secret" },
    { seq: 4, at_ms: an(17, 14, 53), act: "proposed", by: PLANLAYICI, id: ONERI.id },
    { seq: 3, at_ms: an(17, 14, 40), act: "deleted" },
    { seq: 2, at_ms: an(17, 12, 10), act: "linted", findings: 2 },
    { seq: 1, at_ms: an(17, 11, 2), act: "read", by: PLANLAYICI, count: 3 },
  ],
};
