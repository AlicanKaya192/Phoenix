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

/**
 * The file mode writes without asking. The core starts free inside the project,
 * yet the design's security audit (v4d.py `denetim_tanilama`) still counts it
 * as a loosened setting.
 */
export function dosyaGevsekMi(kip: FileMode): boolean {
  return kip !== "ask_always";
}
