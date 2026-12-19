import type { FileMode } from "../protokol/uretilen/FileMode";
import type { ShellMode } from "../protokol/uretilen/ShellMode";

// Each mode from the strictest to the loosest, and the one the core starts with
// (`PermissionConfig::default()`: every command asked, files free inside the project).
const KABUK_SIRASI: readonly ShellMode[] = ["ask_always", "skip_safe_list", "never_ask"];
const KABUK_VARSAYILANI: ShellMode = "ask_always";
const DOSYA_SIRASI: readonly FileMode[] = ["ask_always", "free_in_project"];
const DOSYA_VARSAYILANI: FileMode = "free_in_project";

function varsayilandanGevsek<T>(sira: readonly T[], varsayilan: T, deger: T): boolean {
  return sira.indexOf(deger) > sira.indexOf(varsayilan);
}

/** The shell mode asks less than a new installation does. */
export function kabukGevsekMi(kip: ShellMode): boolean {
  return varsayilandanGevsek(KABUK_SIRASI, KABUK_VARSAYILANI, kip);
}

/** The file mode allows more than a new installation does. */
export function dosyaGevsekMi(kip: FileMode): boolean {
  return varsayilandanGevsek(DOSYA_SIRASI, DOSYA_VARSAYILANI, kip);
}
