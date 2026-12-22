import type { DiffHunk } from "../protokol/uretilen/DiffHunk";
import type { DiffLine } from "../protokol/uretilen/DiffLine";

/** Which line of which version: a removed line is only in the old one. */
export interface FarkSatirYeri {
  taraf: "eski" | "yeni";
  no: number;
}

/** Where a line stands; `null` for the note that a file ends without a line feed. */
export function satirYeri(satir: DiffLine): FarkSatirYeri | null {
  if (satir.new_line !== null) {
    return { taraf: "yeni", no: satir.new_line };
  }
  return satir.old_line === null ? null : { taraf: "eski", no: satir.old_line };
}

export function hunkBasligi(hunk: DiffHunk): string {
  const yer = `@@ −${hunk.old_start},${hunk.old_count} +${hunk.new_start},${hunk.new_count} @@`;
  return hunk.heading ? `${yer} ${hunk.heading}` : yer;
}
