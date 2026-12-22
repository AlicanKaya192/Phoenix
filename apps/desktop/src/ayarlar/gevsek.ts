import type { FileMode } from "../protokol/uretilen/FileMode";
import type { ShellMode } from "../protokol/uretilen/ShellMode";

// Each shell mode from the strictest to the loosest, and the one the core starts with
// (`PermissionConfig::default()`: every command asked).
const KABUK_SIRASI: readonly ShellMode[] = ["ask_always", "skip_safe_list", "never_ask"];
const KABUK_VARSAYILANI: ShellMode = "ask_always";

/** The shell mode asks less than a new installation does. */
export function kabukGevsekMi(kip: ShellMode): boolean {
  return KABUK_SIRASI.indexOf(kip) > KABUK_SIRASI.indexOf(KABUK_VARSAYILANI);
}

// Likewise for files; the core starts free inside the project.
const DOSYA_SIRASI: readonly FileMode[] = ["ask_always", "free_in_project"];
const DOSYA_VARSAYILANI: FileMode = "free_in_project";

/** The file mode asks less than a new installation does. */
export function dosyaGevsekMi(kip: FileMode): boolean {
  return DOSYA_SIRASI.indexOf(kip) > DOSYA_SIRASI.indexOf(DOSYA_VARSAYILANI);
}
