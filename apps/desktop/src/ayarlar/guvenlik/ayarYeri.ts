/** The settings the audit can lead to. */
export type AyarYeri = "kabuk" | "codex" | "kayitli";

/** The element id of a setting on the security page. */
export function ayarKimligi(yer: AyarYeri): string {
  return `ay-yer-${yer}`;
}

/** Goes to the setting: its chosen option gets the focus, which also scrolls it into view. */
export function ayaraGit(yer: AyarYeri): void {
  document
    .getElementById(ayarKimligi(yer))
    ?.querySelector<HTMLElement>("[aria-pressed=true], input:checked, [role=switch]")
    ?.focus();
}
