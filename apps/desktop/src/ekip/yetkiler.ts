import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentPermissions } from "../protokol/uretilen/AgentPermissions";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import type { AgentStanding } from "../protokol/uretilen/AgentStanding";

/** The permissions the core enforces, in the order they are shown. */
export const YETKILER = ["read_files", "write_files", "run_commands", "use_web"] as const;
export type Yetki = (typeof YETKILER)[number];

/** A new agent only reads; the user opens the rest. */
export const YENI_AJAN_YETKISI: AgentPermissions = {
  read_files: true,
  write_files: false,
  run_commands: false,
  use_web: false,
};

export const BUTUN_YETKILER: AgentPermissions = {
  read_files: true,
  write_files: true,
  run_commands: true,
  use_web: true,
};

/** An agent that would be let do more, and what. */
export interface Acilis {
  ajan: string;
  yetkiler: Yetki[];
}

/** What an agent may do with another role, or none, that it may not do now. */
export function acilacaklar(
  tanim: AgentDefinition,
  durum: AgentStanding,
  rol: AgentRole | null,
): Yetki[] {
  return YETKILER.filter(
    (yetki) => tanim.permissions[yetki] && (rol?.limit[yetki] ?? true) && !durum.permissions[yetki],
  );
}
