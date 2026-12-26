/** The settings the audit can lead to. */
export type AyarYeri =
  | "kabuk"
  | "codex"
  | "kayitli"
  | "yerelApi"
  | "webSayfasi"
  | "kopru"
  | "bitisBildirimi"
  | "gozlemci"
  | "ajanTarayicisi";

/** The element id of a setting on the security page. */
export function ayarKimligi(yer: AyarYeri): string {
  return `ay-yer-${yer}`;
}

/**
 * Goes to the setting: its chosen option gets the focus, which also scrolls it
 * into view. One that the policy file locks takes no focus; its reason does.
 */
export function ayaraGit(yer: AyarYeri): void {
  document
    .getElementById(ayarKimligi(yer))
    ?.querySelector<HTMLElement>(
      ".pol-neden, [aria-pressed=true]:enabled, input:checked:enabled, [role=switch]:enabled",
    )
    ?.focus();
}
