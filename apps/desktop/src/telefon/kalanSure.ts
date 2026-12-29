/** Minutes and seconds, as a clock shows them. */
export function kalanSure(ms: number): string {
  const saniye = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(saniye / 60)}:${String(saniye % 60).padStart(2, "0")}`;
}

/** The six digits in two groups, the way they are read aloud. */
export function ikiyeBol(kod: string): string {
  return `${kod.slice(0, 3)} ${kod.slice(3)}`;
}
