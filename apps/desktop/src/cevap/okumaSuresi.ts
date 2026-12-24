/** Nobody looks at a new text at once. */
const FARK_ETME_MS = 3_000;
/** A slow reader's pace: some 150 words a minute. */
const HARF_MS = 65;
const EN_AZ_MS = 7_000;
const EN_COK_MS = 120_000;

/** How long an answer stays on the screen once it is whole: as long as it takes to read. */
export function okumaSuresi(metin: string): number {
  const sure = FARK_ETME_MS + metin.trim().length * HARF_MS;
  return Math.min(EN_COK_MS, Math.max(EN_AZ_MS, sure));
}
