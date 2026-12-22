import type { CodexAccess } from "../protokol/uretilen/CodexAccess";
import type { CodexApproval } from "../protokol/uretilen/CodexApproval";
import type { CodexWriteScope } from "../protokol/uretilen/CodexWriteScope";

// Each choice from the strictest to the loosest, and what the core starts with
// (`CodexAccess::default()`).
export const ONAYLAR: readonly CodexApproval[] = ["every_action", "when_needed", "never"];
export const YAZMA_ALANLARI: readonly CodexWriteScope[] = [
  "read_only",
  "project_folder",
  "everywhere",
];
export const VARSAYILAN: CodexAccess = { approval: "every_action", write_scope: "project_folder" };

/** A choice looser than the default; each has its own warning. */
export type Gevseme =
  Exclude<CodexApproval, "every_action"> | Extract<CodexWriteScope, "everywhere">;

export function onayGevsekMi(onay: CodexApproval): onay is Exclude<CodexApproval, "every_action"> {
  return onay !== "every_action";
}

/** The loosening that needs the user's word before `yeni` holds; `null` when it only tightens. */
export function gevsemesi(eski: CodexAccess, yeni: CodexAccess): Gevseme | null {
  const { approval, write_scope } = yeni;
  if (onayGevsekMi(approval) && ONAYLAR.indexOf(approval) > ONAYLAR.indexOf(eski.approval)) {
    return approval;
  }
  return write_scope === "everywhere" && eski.write_scope !== "everywhere" ? "everywhere" : null;
}
