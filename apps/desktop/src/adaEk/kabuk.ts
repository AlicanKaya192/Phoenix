/** What the shell is to watch for the island. */
export interface IstenenEkler {
  copies: boolean;
  /** The programs whose notifications are told of, by name. */
  programs: readonly string[];
  /** Their words too, and not only how many there are. */
  with_words: boolean;
}

export type EkHaberi =
  | { told: "copied"; text: string }
  | { told: "notified"; program: string; count: number; words: string | null };

/** What the island shows beside the agents; see `extras.rs`. */
export interface EkKabugu {
  /** Watches for this alone from now on. */
  izle(istenen: IstenenEkler, haber: (haber: EkHaberi) => void): Promise<void>;
  /** Puts a text back for the user to paste. */
  kopyala(metin: string): Promise<void>;
  /** The programs that have a notification now; `null` where the system tells nobody. */
  programlar(): Promise<string[] | null>;
}
