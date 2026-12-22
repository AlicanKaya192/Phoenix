import type { AjanTuru } from "../ortak/ajanlar";
import type { PencereKabugu } from "../pencere/usePencere";
import type { CekirdekBaglantisi } from "../protokol/istemci";

export interface DiscordDurumu {
  client_id: string;
  text: string;
}

/**
 * What the interface needs from the desktop shell. `src/kabuk/kabuk.ts`
 * provides it; tests pass a fake.
 */
export interface Kabuk extends PencereKabugu {
  cekirdekBaglantisi(): Promise<CekirdekBaglantisi>;
  /** The folder the user picked, or `null` if they cancelled. */
  klasorSec(): Promise<string | null>;
  disaridaAc(url: string): Promise<void>;
  /**
   * Opens the agent CLI's own sign-in in a terminal window. Resolves when that
   * window closes, or at once where the system does not tell.
   */
  girisTerminaliAc(ajan: AjanTuru): Promise<void>;
  /** Whether Phoenix starts when the user signs in to the computer. */
  acilistaBaslat(): Promise<boolean>;
  acilistaBaslatAyarla(acik: boolean): Promise<void>;
  /** Shows the line on the user's Discord profile while Discord runs; `null` takes it off. */
  discordDurumu(durum: DiscordDurumu | null): Promise<void>;
}
