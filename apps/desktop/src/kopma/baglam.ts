import { createContext } from "react";

/** What can be done about an agent whose process ended. */
export interface KopmaIslevleri {
  /** Has the calls made again that were cut off at the event `seq`. */
  yinele: (seq: number) => Promise<void>;
  /** Goes to the composer: the next message says what to do instead. */
  mesajYaz: () => void;
  yeniOturum: () => void;
}

/** `null` where the session cannot be answered from, such as a read-only one. */
export const KopmaBaglami = createContext<KopmaIslevleri | null>(null);
