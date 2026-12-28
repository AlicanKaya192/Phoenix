import type { SecilenOge } from "./oge";

/** Where the preview stands in the window, in the screen's own pixels. */
export interface OnizlemeYeri {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the shell tells of the preview. */
export type OnizlemeHaberi =
  | { kind: "opened"; address: string; is_local: boolean }
  /** The page would go there; the user is asked first. */
  | { kind: "asked"; address: string; site: string }
  /** The preview never goes there. */
  | { kind: "refused"; address: string }
  | { kind: "picked"; element: SecilenOge };

/** What the user draws with over the page. */
export type CizimAraci = "pen" | "box" | "text";
/** What becomes of what is drawn; `rest` gives the page its clicks back. */
export type IsaretIsi =
  { do: "draw"; tool: CizimAraci } | { do: "rest" } | { do: "undo" } | { do: "clear" };

/** What the preview needs from the desktop shell. Its page stands above everything the window draws. */
export interface OnizlemeKabugu {
  ac(adres: string, yer: OnizlemeYeri, haber: (haber: OnizlemeHaberi) => void): Promise<void>;
  /** The user's answer about the site that was asked for last. */
  yanitla(site: string, izin: boolean, yer: OnizlemeYeri): Promise<void>;
  /** `null` hides it. */
  yerlestir(yer: OnizlemeYeri | null): Promise<void>;
  yenile(): Promise<void>;
  ogeSec(acik: boolean): Promise<void>;
  isaretle(is: IsaretIsi): Promise<void>;
  /** The page with what is drawn on it, a PNG as base64; `null` where none can be taken. */
  goruntu(): Promise<string | null>;
  kapat(): Promise<void>;
}
