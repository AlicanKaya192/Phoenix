import type { AjanTuru } from "../../ortak/ajanlar";
import type { WorktreeInfo } from "../../protokol/uretilen/WorktreeInfo";
import type { WorktreeRemoval } from "../../protokol/uretilen/WorktreeRemoval";
import type { BirlestirmeVerisi } from "../birlestirme/birlestirmeVerisi";
import type { IzBul } from "./dosyaGecmisi";
import type { DosyaOkumasi } from "./useDosyalar";

/** An agent as the room names it. */
export interface Kim {
  ajan: AjanTuru;
  ad: string | null;
}

export type KaldirmaDurumu =
  | { tur: "soruluyor" }
  | { tur: "suruyor" }
  /** The core kept the worktree, and why. */
  | { tur: "engellendi"; engel: Exclude<WorktreeRemoval, { outcome: "removed" }> }
  | { tur: "hata"; neden: string };

export interface Kaldirma {
  worktree: WorktreeInfo;
  durum: KaldirmaDurumu;
}

/** What the control room's files tab and card show, and what they ask for. */
export interface DosyaVerisi extends Omit<DosyaOkumasi, "yenile"> {
  izler: IzBul;
  /** The file whose difference is shown. */
  secili: string | null;
  onDosya: (yol: string) => void;
  /** The agents of the sessions in a folder; without an open one, of the last that was. */
  ajanlari: (klasor: string, acikOturumlar: readonly string[] | null) => readonly Kim[];
  onKlasor: (klasor: string) => void;
  kaldirma: Kaldirma | null;
  /** Asks whether to remove a worktree. */
  onKaldir: (worktree: WorktreeInfo) => void;
  /** Removes the one asked about. */
  onKaldirmaOnayi: () => void;
  onKaldirmaIptali: () => void;
  /** The merge queue of the same project, which can stand in the tab instead. */
  birlestirme: BirlestirmeVerisi;
  simdi: Date;
  /** Opens a file's difference in the chat; absent where no chat works in the folder. */
  onFarkiAc?: (yol: string) => void;
  /** What nothing reports yet is drawn only in the design-data mode. */
  tumu: boolean;
}
