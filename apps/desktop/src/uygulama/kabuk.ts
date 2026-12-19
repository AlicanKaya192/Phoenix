import type { CekirdekBaglantisi } from "../protokol/istemci";

/**
 * What the interface needs from the desktop shell. `src/kabuk/kabuk.ts`
 * provides it; tests pass a fake.
 */
export interface Kabuk {
  cekirdekBaglantisi(): Promise<CekirdekBaglantisi>;
  /** The folder the user picked, or `null` if they cancelled. */
  klasorSec(): Promise<string | null>;
  disaridaAc(url: string): Promise<void>;
  /** Whether Phoenix starts when the user signs in to the computer. */
  acilistaBaslat(): Promise<boolean>;
  acilistaBaslatAyarla(acik: boolean): Promise<void>;
}
