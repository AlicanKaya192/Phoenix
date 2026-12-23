import type { MergeApproval } from "../../protokol/uretilen/MergeApproval";
import type { MergeQueue } from "../../protokol/uretilen/MergeQueue";
import type { MergeRefusal } from "../../protokol/uretilen/MergeRefusal";
import type { MergeRun } from "../../protokol/uretilen/MergeRun";
import type { MergeSetup } from "../../protokol/uretilen/MergeSetup";
import type { MergeTrial } from "../../protokol/uretilen/MergeTrial";

/** Why the last request did nothing. */
export type Engel = { tur: "ret"; ret: MergeRefusal } | { tur: "hata"; neden: string };

export type BirlestirmePenceresi =
  /** Switches the queue on, or changes its command. */
  | { tur: "kur" }
  /** Asks for the yes to exactly this. */
  | { tur: "onay"; onay: MergeApproval };

/** What the merge queue shows in the files tab, and what it asks for. */
export interface BirlestirmeVerisi {
  /** The queue stands in the place of the changed files. */
  acik: boolean;
  onBolum: (kuyruk: boolean) => void;
  /** `undefined` until the first answer, `null` where there is no repository. */
  kuyruk: MergeQueue | null | undefined;
  /** The last reading failed; `kuyruk` is what an earlier one said. */
  okunamadi: boolean;
  pencere: BirlestirmePenceresi | null;
  onPencere: (pencere: BirlestirmePenceresi | null) => void;
  engel: Engel | null;
  /** A request that changes something is under way. */
  bekliyor: boolean;
  onKur: (ayar: MergeSetup) => void;
  onKapat: () => void;
  onEkle: (dal: string) => void;
  onCikar: (dal: string) => void;
  /** Tries the queue with the command on the screen. */
  onDene: (komut: string) => void;
  onDurdur: () => void;
  onOnayla: (onay: MergeApproval) => void;
}

/** Whether a run goes on now. */
export function suruyorMu(kosu: MergeRun | null): boolean {
  return kosu !== null && kosu.end === null;
}

/** The trial that says the most: the last one the command failed in. */
export function sonBasarisiz(kosu: MergeRun | null): MergeTrial | undefined {
  return kosu?.trials
    .filter(({ outcome: { outcome } }) => outcome === "failed" || outcome === "timed_out")
    .at(-1);
}

/** The smallest part of the search a branch was tried in. */
export function dalinDenemesi(kosu: MergeRun | null, dal: string): MergeTrial | undefined {
  return kosu?.trials
    .filter(({ kind, branches }) => kind === "batch" && branches.includes(dal))
    .at(-1);
}

/** Enough of a commit's id to tell it by, as git itself shortens it. */
export function kisaCommit(commit: string): string {
  return commit.slice(0, 8);
}

const GORUNMEYEN = /[\p{C}\p{Default_Ignorable_Code_Point}]/gu;

/**
 * A name an agent chose, with whatever does not show written out: a hidden
 * character could make one branch look like another.
 */
export function gorunur(ad: string): string {
  return ad.replace(
    GORUNMEYEN,
    (harf) => `[U+${(harf.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}]`,
  );
}
