import type { Istemci } from "../protokol/istemci";
import type { TriggerListing } from "../protokol/uretilen/TriggerListing";
import { ORNEK_LISTE } from "../rutin/ornekRutinler";

const SAAT_MS = 3_600_000;
export const SIMDI = new Date("2026-12-26T10:00:00Z");
export const ORNEK_KLASOR = "~/code/odyssey";

/** What the design's frames show: two hooks, two orders, everything off. */
export const ORNEK_TETIKLER: TriggerListing = {
  allowed: true,
  webhook: {
    on: false,
    address: null,
    routine_id: ORNEK_LISTE.routines[0]?.id ?? null,
    has_key: true,
  },
  github_on: false,
  github: [
    {
      id: "istekler",
      routine_id: ORNEK_LISTE.routines[0]?.id ?? "",
      event: "pull_request",
      repository: "odyssey/ders",
      looked_ms: null,
      problem: null,
    },
  ],
  hooks_on: false,
  hooks: [
    {
      id: "bicim",
      draft: { event: "file_written", command: "ruff format {file}", folder: ORNEK_KLASOR },
      fingerprint: "a",
      approved: true,
      last: null,
    },
    {
      id: "test",
      draft: {
        event: "session_ended",
        command: "pytest -q && npm run lint",
        folder: ORNEK_KLASOR,
      },
      fingerprint: "b",
      approved: false,
      last: null,
    },
  ],
  standing_on: false,
  standing_hours: 24,
  standing: [
    {
      id: "changelog",
      text: "CHANGELOG girdilerini Türkçe yaz",
      folder: ORNEK_KLASOR,
      until_ms: SIMDI.getTime() + 3 * SAAT_MS,
    },
    {
      id: "testler",
      text: "Her commit'ten önce ilgili testleri çalıştır",
      folder: ORNEK_KLASOR,
      until_ms: SIMDI.getTime() + 21 * SAAT_MS,
    },
  ],
};

/** Answers every request with the sample, as nothing in the design's frames changes. */
export const ORNEK_CEKIRDEK: Pick<Istemci, "istek"> = {
  istek: async (istek) =>
    istek.method === "routines"
      ? { type: "routines", reply: { kind: "listing", listing: ORNEK_LISTE } }
      : { type: "triggers", reply: { kind: "listing", listing: ORNEK_TETIKLER } },
};
