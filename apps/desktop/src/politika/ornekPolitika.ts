import type { PolicyLimits } from "../protokol/uretilen/PolicyLimits";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import { SINIRSIZ } from "./kilitler";

// The policy files of the design's frames (v5c.py `politika`, `politika_bozuk`), also read by tests.

const YOL = "C:\\ProgramData\\Phoenix\\policy.json";

/** `PolicyLimits::strictest()` of the core: what holds while the file is not understood. */
export const EN_SIKI: PolicyLimits = {
  shell_mode: "ask_always",
  file_mode: "ask_always",
  codex: { approval: "every_action", write_scope: "read_only" },
  allow_rules: false,
  saved_rules: false,
  providers: [],
  moving_chats: false,
  vault_for_agents: false,
  memory_for_agents: false,
  mcp_servers: false,
  merge_queue: false,
  remote_access: false,
  triggers: false,
  routines: false,
  plugins: false,
  computer_use: false,
  agent_browser: false,
  local_api: false,
  web_page: false,
  bridge: false,
  finish_notice: false,
  watcher: false,
  network: "off",
};

export const POLITIKA_YOK: PolicyReport = {
  path: YOL,
  state: { kind: "absent" },
  limits: SINIRSIZ,
};

export const ORNEK_POLITIKA: PolicyReport = {
  path: YOL,
  state: { kind: "active" },
  limits: {
    ...SINIRSIZ,
    shell_mode: "skip_safe_list",
    codex: { approval: "every_action", write_scope: "everywhere" },
    providers: ["claude", "codex"],
    remote_access: false,
    triggers: false,
    network: "ask",
  },
};

export const BOZUK_POLITIKA: PolicyReport = {
  path: YOL,
  state: { kind: "broken", problem: "syntax", line: 14 },
  limits: EN_SIKI,
};
