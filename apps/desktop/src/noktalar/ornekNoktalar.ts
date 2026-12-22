import type { ChangedFile } from "../protokol/uretilen/ChangedFile";
import type { CheckpointInfo } from "../protokol/uretilen/CheckpointInfo";

/** The sample data of the design's checkpoints (v4d.py `sohbet_noktalar`). */
const nokta = (
  saat: [number, number, number],
  reason: CheckpointInfo["reason"],
  agent: CheckpointInfo["agent"],
  files_changed: number,
): CheckpointInfo => ({
  id: saat.join(":"),
  taken_at_ms: new Date(2026, 11, 22, ...saat).getTime(),
  reason,
  session_id: null,
  agent,
  files_changed,
  left_out: 0,
});

export const ORNEK_NOKTALAR: readonly CheckpointInfo[] = [
  nokta([14, 54, 2], "tool", "claude", 1),
  nokta([14, 53, 39], "tool", "codex", 2),
  nokta([14, 53, 12], "tool", "codex", 1),
  nokta([14, 52, 7], "prompt", "claude", 0),
  nokta([14, 51, 24], "prompt", "claude", 0),
];

export const ORNEK_SECILI = "14:53:12";

const dosya = (path: string, added: number, removed: number): ChangedFile => ({
  path,
  old_path: null,
  kind: "modified",
  added,
  removed,
  binary: false,
  hidden: false,
});

export const ORNEK_ONIZLEME: readonly ChangedFile[] = [
  dosya("app/ders/oynatici.py", 2, 9),
  dosya("app/ders/durum.py", 2, 0),
  dosya("CHANGELOG.md", 0, 3),
];
