const BIN = 1_000;
const MILYON = 1_000_000;

/** Token counts as the design writes them: 82k, 1M. */
export function kisaSayi(sayi: number): string {
  if (sayi >= MILYON) {
    return `${Math.round((sayi / MILYON) * 10) / 10}M`;
  }
  return sayi >= BIN ? `${Math.round(sayi / BIN)}k` : String(sayi);
}
