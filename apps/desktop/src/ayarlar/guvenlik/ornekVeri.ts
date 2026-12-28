/*
 * The sample data of the kept permissions and the audit (v4d.py `kayitli_izinler`, v6b.py
 * `guvenlik_denetimi`), shown only in the design-data mode.
 */
import type { AuditFinding } from "../../protokol/uretilen/AuditFinding";
import type { SavedRule } from "../../protokol/uretilen/SavedRule";
import type { SecurityAudit } from "../../protokol/uretilen/SecurityAudit";

export const SIMDI = new Date(2026, 11, 22, 14, 54);
const SAAT_MS = 3_600_000;
const DENETIM_ANI = new Date(2026, 11, 22, 14, 20).getTime();

function izin(pattern: string, proje: string, saat: number): SavedRule {
  return {
    id: pattern,
    project: `C:/kod/${proje}`,
    tool: "Bash",
    pattern,
    expires_at_ms: SIMDI.getTime() + saat * SAAT_MS,
  };
}

export const KAYITLI_IZINLER: SavedRule[] = [
  izin("pytest *", "Odyssey", 23),
  izin("npm run lint", "Odyssey", 6),
  izin("cargo test *", "Phoenix", 2),
];

const ORTAK: AuditFinding[] = [
  { check: "loopback_only", state: "passed" },
  { check: "store_encrypted", state: "passed" },
  { check: "data_folder_closed", state: "passed" },
];
const DOSYA: AuditFinding = { check: "file_changes", mode: "free_in_project", state: "passed" };
const KAYIT: AuditFinding = { check: "saved_rules", on: false, count: 0, state: "passed" };
const TASIMA: AuditFinding = { check: "moving_chats", on: false, state: "passed" };
const VAULT: AuditFinding = {
  check: "vault_for_agents",
  read: false,
  commands: false,
  write: false,
  state: "passed",
};

const HAFIZA: AuditFinding = {
  check: "memory",
  on: false,
  merging: false,
  past_sessions: false,
  keeps_unasked: false,
  across_projects: false,
  state: "passed",
};

const ODALAR: AuditFinding = { check: "rooms", count: 0, state: "passed" };

const MCP: AuditFinding = { check: "mcp_servers", count: 0, state: "passed" };

export const YENI_KURULUM_DENETIMI: SecurityAudit = {
  at_ms: DENETIM_ANI,
  findings: [
    ...ORTAK,
    { check: "shell_commands", mode: "ask_always", state: "passed" },
    DOSYA,
    {
      check: "codex",
      access: { approval: "every_action", write_scope: "project_folder" },
      state: "passed",
    },
    KAYIT,
    TASIMA,
    VAULT,
    HAFIZA,
    ODALAR,
    MCP,
  ],
};

export const GEVSEK_DENETIM: SecurityAudit = {
  at_ms: DENETIM_ANI,
  findings: [
    ...ORTAK,
    { check: "shell_commands", mode: "skip_safe_list", state: "loosened" },
    DOSYA,
    {
      check: "codex",
      access: { approval: "when_needed", write_scope: "project_folder" },
      state: "loosened",
    },
    KAYIT,
    TASIMA,
    VAULT,
    HAFIZA,
    ODALAR,
    MCP,
  ],
};
