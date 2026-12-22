import type { ProjectChanges } from "../../protokol/uretilen/ProjectChanges";
import type { DosyaMetinleri } from "./metinler/tr";
import type { DosyaOkumasi } from "./useDosyalar";

/** Why there is nothing to list yet, or at all. */
export function durumMetni(
  m: DosyaMetinleri,
  { klasor, degisiklikler }: Pick<DosyaOkumasi, "klasor" | "degisiklikler">,
): string {
  if (klasor === null) {
    return m.projeYok;
  }
  if (degisiklikler.deger === null) {
    return m.depoDegil;
  }
  return degisiklikler.hata ? m.okunamadi : m.okunuyor;
}

/** Said of a repository without changes; a worktree is compared with what it left. */
export function bosMetni(m: DosyaMetinleri, { base }: Pick<ProjectChanges, "base">): string {
  return base === null ? m.degisiklikYok : m.daldanBeriYok(base);
}
