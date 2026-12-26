export interface TerminalBoyutu {
  columns: number;
  rows: number;
}

/** What a terminal shows, as bytes, and once that its shell has ended. */
export type TerminalHaberi = ArrayBuffer | "ended";

/**
 * The user's own shell, from the desktop shell. The core has no part in it, so no agent can
 * type into one or read it.
 */
export interface TerminalKabugu {
  /** Opens one in the folder, or in the user's own for `null`. */
  ac(
    klasor: string | null,
    boyut: TerminalBoyutu,
    haber: (haber: TerminalHaberi) => void,
  ): Promise<{ id: number; shell: string }>;
  yaz(id: number, metin: string): Promise<void>;
  boyutla(id: number, boyut: TerminalBoyutu): Promise<void>;
  /** So many bytes are drawn; the shell holds the rest back until they are. */
  cizildi(id: number, bayt: number): Promise<void>;
  /** The programs that would end with it, beside its shell. */
  calisanlar(id: number): Promise<string[]>;
  kapat(id: number): Promise<void>;
}
