/** A newer version than the one that runs. */
export interface BulunanSurum {
  version: string;
  /** What is new, as the release carries it; see `yenilikler.ts`. */
  notes: string | null;
}

/** How much of the package has come. */
export interface GelenPaket {
  bytes: number;
  of: number | null;
}

/** What a rejected call of the shell's says. */
export type GuncellemeSorunu =
  "unreachable" | "not_ours" | "stopped" | "core_busy" | "not_installed" | "no_permission";

/** What updating Phoenix needs from the shell. Every call rejects with a `GuncellemeSorunu`. */
export interface GuncellemeKabugu {
  /** Asks whether there is a newer version; `null` when this is the newest. */
  bak(): Promise<BulunanSurum | null>;
  /** Fetches what `bak` found and proves that it is Phoenix's. */
  indir(gelen: (paket: GelenPaket) => void): Promise<void>;
  durdur(): Promise<void>;
  /** Hands over to the installer; the page goes with the version that runs. */
  kur(): Promise<void>;
}
