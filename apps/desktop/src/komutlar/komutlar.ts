import type { SimgeAdi } from "../ortak/Simge";
import type { BoardRequest } from "../protokol/uretilen/BoardRequest";
import type { BrowserRequest } from "../protokol/uretilen/BrowserRequest";
import type { LaterRequest } from "../protokol/uretilen/LaterRequest";
import type { LoginRequest } from "../protokol/uretilen/LoginRequest";
import type { McpRequest } from "../protokol/uretilen/McpRequest";
import type { MemoryRequest } from "../protokol/uretilen/MemoryRequest";
import type { MergeRequest } from "../protokol/uretilen/MergeRequest";
import type { PhoneRequest } from "../protokol/uretilen/PhoneRequest";
import type { PluginRequest } from "../protokol/uretilen/PluginRequest";
import type { RecipeRequest } from "../protokol/uretilen/RecipeRequest";
import type { Request } from "../protokol/uretilen/Request";
import type { RoomRequest } from "../protokol/uretilen/RoomRequest";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";
import type { TriggerRequest } from "../protokol/uretilen/TriggerRequest";
import { type Kisayol, RAKAM } from "./tus";

/**
 * What lets an agent go on: only the card that shows what it asks may do it.
 * None of these can be a command, so none has a line in the palette or a shortcut.
 */
export const ONAY_EYLEMLERI = [
  "izin-ver",
  "oturumda-sorma",
  "projede-sorma",
  "sir-ver",
  "hafizaya-kaydet",
  "soruya-cevap",
  "plani-onayla",
  "modeli-yukselt",
  "hepsini-onayla",
] as const;
export type OnayEylemi = (typeof ONAY_EYLEMLERI)[number];

type IstekSinifi = "okur" | "degistirir" | "yerinde" | "onay";

/**
 * What each request to the core means for a command:
 * - `okur`: only reads; any command may lead to it.
 * - `degistirir`: changes something; the command has to name it.
 * - `yerinde`: speaks for the user, changes what they set or cannot be taken back; it
 *   belongs to the dialog or page that shows what it does, and no command makes it.
 * - `onay`: gives an agent a permission, a secret or an answer; only its card makes it.
 *
 * Every request has to be here, so a new one cannot be forgotten.
 */
export const ISTEK_SINIFI = {
  hello: "okur",
  list_sessions: "okur",
  search_sessions: "okur",
  replay_events: "okur",
  agent_status: "okur",
  agent_quota: "okur",
  ask_agent_quota: "okur",
  spending_since: "okur",
  computer_usage: "okur",
  list_models: "okur",
  find_local_models: "okur",
  get_agent_definitions: "okur",
  get_guidelines: "okur",
  read_guideline_file: "okur",
  preview_instructions: "okur",
  preview_move: "okur",
  get_permission_settings: "okur",
  get_agent_limits: "okur",
  list_agent_history: "okur",
  list_chat_export: "okur",
  read_agent_history: "okur",
  get_workspace_settings: "okur",
  project_changes: "okur",
  file_difference: "okur",
  list_worktrees: "okur",
  list_checkpoints: "okur",
  preview_checkpoint: "okur",
  list_saved_rules: "okur",
  audit_security: "okur",
  diagnostic_package: "okur",
  list_library: "okur",
  open_library_file: "okur",
  find_skills: "okur",
  list_picture_windows: "okur",
  hide_secrets: "okur",
  preview_library_file: "okur",
  get_vault_settings: "okur",
  list_vault_notes: "okur",
  read_vault_note: "okur",
  search_vault_notes: "okur",
  list_vault_versions: "okur",
  look_over_vault_carry: "okur",
  list_obsidian_vaults: "okur",
  get_session_tree: "okur",
  suggest_sessions: "okur",
  list_backups: "okur",
  preview_backup: "okur",
  get_policy: "okur",
  list_trusted_folders: "okur",
  get_routing: "okur",
  try_routing: "okur",
  try_command: "okur",

  stop_session: "degistirir",
  close_computer: "degistirir",
  remove_session: "degistirir",
  mark_session: "degistirir",
  remove_agent_session: "degistirir",
  add_agent_sessions: "degistirir",
  take_over_agent_sessions: "degistirir",
  take_over_chat_export: "degistirir",
  pause_all: "degistirir",
  // Adds a session to the list; no agent starts before the user writes in it.
  fork_session: "degistirir",
  // Says whether an agent has to show a plan first; it approves none and allows no call.
  set_plan_gate: "degistirir",
  // The agent is asked how full its context is; the answer comes as an event.
  measure_context: "okur",
  // The agent sums its own chat up; what was said stays on record.
  compact_session: "degistirir",
  // Another model or effort for a session that is there; its agent stays.
  change_model: "degistirir",
  // Makes an empty folder, the same one until a session starts in it.
  scratch_folder: "degistirir",

  start_session: "yerinde",
  start_scratch_session: "yerinde",
  summarise_branch: "yerinde",
  send_message: "yerinde",
  send_queued_now: "yerinde",
  take_picture: "yerinde",
  keep_picture: "yerinde",
  forget_picture: "yerinde",
  answer_permission: "onay",
  ask_nothing: "onay",
  answer_secret: "onay",
  answer_question: "onay",
  answer_plan: "onay",
  repeat_interrupted: "onay",
  // The helper makes it for an agent, with the key of its session.
  use_plan: "onay",
  // The helper makes it for an agent; the draft it shows is saved by its card alone.
  propose_settings: "onay",
  use_skill: "onay",
  weather: "onay",
  suggest_skill: "onay",
  suggest_agent: "onay",
  suggest_skills_from: "onay",
  answer_settings_draft: "yerinde",
  // A skill tells every agent what to do: only the card that shows it adds it.
  answer_skill_suggestion: "yerinde",
  answer_agent_suggestion: "yerinde",
  // Phoenix goes to an address an agent named: only the card that shows it says so.
  look_at_skill_source: "yerinde",
  answer_skill_source: "yerinde",
  ask_permission: "onay",
  run_with_secret: "onay",
  hand_off: "yerinde",
  hand_off_to_new: "yerinde",
  move_session: "yerinde",
  resume_all: "yerinde",
  set_permission_settings: "onay",
  // The broker makes it for an agent, with the key of its session.
  use_vault: "onay",
  show_app: "onay",
  use_memory: "onay",
  use_room: "onay",
  use_thread: "onay",
  // The helper makes it for an agent, with the key of its session.
  use_document: "onay",
  // Only the page beside the chat says what the new text is.
  edit_document: "yerinde",
  use_computer: "onay",
  use_phone: "onay",
  use_browser: "onay",
  // As the strictest of what it holds; `TARAYICI_ISTEK_SINIFI` tells them apart.
  browser: "onay",
  // As the strictest of what it holds; `KASA_ISTEK_SINIFI` tells them apart.
  logins: "onay",
  // It says what agents may read and write there.
  set_vault_settings: "onay",
  // As the strictest of what it holds; `MCP_ISTEK_SINIFI` tells them apart.
  mcp: "onay",
  // Its keys open what was said to any program that has one.
  local_api: "onay",
  // It says where agents run and where they may go from there, and takes keys.
  container: "onay",
  // What it opens runs before any card is shown.
  trust_folder: "onay",
  // Lets a tab of the browser in.
  web_page: "onay",
  // Lets a phone in, and says what it may do.
  phones: "onay",
  // Says who may write to the agents.
  bridge: "onay",
  // Says where something goes out to.
  finish_notice: "onay",
  // Says which model sees the calls.
  watcher: "onay",
  // Likewise, with `HAFIZA_ISTEK_SINIFI`.
  memory: "onay",
  // As the strictest of what it holds; `PANO_ISTEK_SINIFI` tells them apart.
  board: "yerinde",
  // As the strictest of what it holds; `ODA_ISTEK_SINIFI` tells them apart.
  room: "yerinde",
  // As the strictest of what it holds; `KUYRUK_ISTEK_SINIFI` tells them apart.
  merge: "onay",
  // As the strictest of what it holds; `RUTIN_ISTEK_SINIFI` tells them apart.
  routines: "onay",
  // As the strictest of what it holds; `TARIF_ISTEK_SINIFI` tells them apart.
  recipes: "onay",
  // As the strictest of what it holds; `TETIK_ISTEK_SINIFI` tells them apart.
  triggers: "onay",
  // As the strictest of what it holds; `EKLENTI_ISTEK_SINIFI` tells them apart.
  plugins: "onay",
  // As the strictest of what it holds; `SONRA_ISTEK_SINIFI` tells them apart.
  later_messages: "yerinde",
  // The helper makes these for the CLI of a session.
  start_mcp_server: "onay",
  mcp_headers: "onay",
  relay_to_mcp_server: "onay",
  set_agent_definitions: "yerinde",
  set_agent_roles: "yerinde",
  set_guidelines: "yerinde",
  import_guidelines: "yerinde",
  set_agent_limits: "yerinde",
  set_workspace_settings: "yerinde",
  // It says which provider a job may go to.
  set_routing: "yerinde",
  set_local_model_finding: "yerinde",
  set_local_model_enabled: "yerinde",
  remove_worktree: "yerinde",
  restore_checkpoint: "yerinde",
  remove_saved_rule: "yerinde",
  distrust_folder: "yerinde",
  save_library_file: "yerinde",
  change_skills: "yerinde",
  write_vault_note: "yerinde",
  remove_vault_note: "yerinde",
  remove_vault_folder: "yerinde",
  restore_vault_version: "yerinde",
  carry_vault: "yerinde",
  set_backup_folder: "yerinde",
  make_backup: "yerinde",
  restore_backup: "yerinde",
  // Cannot be undone, so only where the user is asked first.
  delete_session: "yerinde",
  // Neither can this: only where what is in the trash is in sight.
  delete_vault_versions: "yerinde",
  // What the file says may be looser than what held until then.
  read_policy_again: "yerinde",
  // It loosens how the next ones are kept.
  set_backup_care: "onay",
  // Everything that was said leaves the computer, encrypted.
  set_backup_remote: "onay",
  send_backup: "onay",
  // It writes them where anybody can read them.
  export_chats: "onay",
  // Whoever has the key can read every backup.
  export_backup_key: "onay",
} as const satisfies Record<Request["method"], IstekSinifi>;

/** The same for what one `mcp` request holds. */
export const MCP_ISTEK_SINIFI = {
  list: "okur",
  // It opens files of other programs, and only when the user asks for it.
  read_cli_files: "yerinde",
  import: "yerinde",
  remove: "yerinde",
  switch_off: "yerinde",
  // It carries the values.
  save: "onay",
  switch_on: "onay",
  try: "onay",
  // From there on agents use the account.
  connect: "onay",
  await_account: "onay",
  give_up_account: "yerinde",
  disconnect: "yerinde",
} as const satisfies Record<McpRequest["kind"], IstekSinifi>;

/** The same for what one `memory` request holds. */
export const HAFIZA_ISTEK_SINIFI = {
  list: "okur",
  of_session: "okur",
  delete: "yerinde",
  undo_merge: "yerinde",
  // It leaves a line in the memory's log.
  lint: "yerinde",
  // It says whether agents may use the memory.
  set_settings: "onay",
  // What the user agrees to is given to agents.
  answer: "onay",
  restore: "onay",
} as const satisfies Record<MemoryRequest["ask"], IstekSinifi>;

/** The same for what one `board` request holds. */
export const PANO_ISTEK_SINIFI = {
  cards: "okur",
  prepare_start: "okur",
  add: "yerinde",
  edit: "yerinde",
  move: "yerinde",
  remove: "yerinde",
  // It starts an agent; the panel shows with what, where and under which permissions.
  start: "yerinde",
} as const satisfies Record<BoardRequest["kind"], IstekSinifi>;

/** The same for what one `room` request holds. */
export const ODA_ISTEK_SINIFI = {
  view: "okur",
  // It lets agents set each other to work; the room says so before it is opened.
  set_open: "yerinde",
  set_leader: "yerinde",
  // It may start a turn of every agent there.
  post: "yerinde",
  add_note: "yerinde",
  delete_note: "yerinde",
} as const satisfies Record<RoomRequest["ask"], IstekSinifi>;

/** The same for what one `merge` request holds. */
export const KUYRUK_ISTEK_SINIFI = {
  look: "okur",
  put: "yerinde",
  take_out: "yerinde",
  stop: "yerinde",
  switch_off: "yerinde",
  // These let the user's command run what agents wrote.
  set_up: "onay",
  start: "onay",
  // It writes the target branch.
  approve: "onay",
} as const satisfies Record<MergeRequest["kind"], IstekSinifi>;

/** The same for what one `routines` request holds. */
export const RUTIN_ISTEK_SINIFI = {
  look: "okur",
  next_times: "okur",
  // What is kept is switched off.
  add: "yerinde",
  edit: "yerinde",
  remove: "yerinde",
  // These let an agent work while nobody watches.
  switch: "onay",
  answer_missed: "onay",
  try_run: "onay",
  stop_run: "yerinde",
} as const satisfies Record<RoutineRequest["kind"], IstekSinifi>;

/** The same for what one `recipes` request holds. */
export const TARAYICI_ISTEK_SINIFI = {
  look: "okur",
  watch: "okur",
  remove_site: "yerinde",
  set_minutes: "yerinde",
  close: "yerinde",
  // These open more to agents.
  switch: "onay",
  add_site: "onay",
  visit_unasked: "onay",
  write_secrets: "onay",
} as const satisfies Record<BrowserRequest["kind"], IstekSinifi>;

/** The same for what one `logins` request holds. */
export const KASA_ISTEK_SINIFI = {
  look: "okur",
  // It lets agents ask for a login.
  switch: "onay",
  // Only the user types a password, and one that is gone does not come back.
  add: "onay",
  remove: "onay",
} as const satisfies Record<LoginRequest["kind"], IstekSinifi>;

/** The same for what one `recipes` request holds. */
export const TARIF_ISTEK_SINIFI = {
  look: "okur",
  preview: "okur",
  import: "yerinde",
  remove: "yerinde",
  set_depth: "yerinde",
  stop_batch: "yerinde",
  remove_batch: "yerinde",
  // These have work done while nobody asks.
  approve: "onay",
  start_batch: "onay",
  go_on_with_batch: "onay",
} as const satisfies Record<RecipeRequest["kind"], IstekSinifi>;

/** The same for what one `triggers` request holds. */
export const TETIK_ISTEK_SINIFI = {
  look: "okur",
  pick_routine: "yerinde",
  edit_hook: "yerinde",
  remove_hook: "yerinde",
  set_standing_hours: "yerinde",
  // It speaks for the user in every turn.
  add_standing: "yerinde",
  cancel_standing: "yerinde",
  remove_github: "yerinde",
  switch_standing: "yerinde",
  // These let something run while nobody asks, or open the door for it.
  switch_webhook: "onay",
  switch_github: "onay",
  add_github: "onay",
  make_key: "onay",
  copy_key: "onay",
  switch_hooks: "onay",
  add_hook: "onay",
  approve_hook: "onay",
} as const satisfies Record<TriggerRequest["kind"], IstekSinifi>;

/** The same for what one `plugins` request holds. */
export const EKLENTI_ISTEK_SINIFI = {
  list: "okur",
  look_at: "okur",
  switch_off: "yerinde",
  remove: "yerinde",
  set_value: "yerinde",
  // Somebody else's program comes in with the one and runs with the other.
  install: "onay",
  switch_on: "onay",
} as const satisfies Record<PluginRequest["kind"], IstekSinifi>;

/** The same for what one `later_messages` request holds. */
export const SONRA_ISTEK_SINIFI = {
  look: "okur",
  // Each speaks for the user, now or later.
  add: "yerinde",
  edit: "yerinde",
  cancel: "yerinde",
  send_now: "yerinde",
} as const satisfies Record<LaterRequest["kind"], IstekSinifi>;

/** The same for what one `phones` request holds. */
export const TELEFON_ISTEK_SINIFI = {
  look: "okur",
  // Nothing more is open after them.
  cancel_invitation: "yerinde",
  remove: "yerinde",
  // It says which chats leave the computer.
  show: "yerinde",
  show_all: "onay",
  // Lets phones in, and says what they may do.
  switch: "onay",
  invite: "onay",
  codes_match: "onay",
  set_rights: "onay",
} as const satisfies Record<PhoneRequest["do"], IstekSinifi>;

export function istekSinifi(istek: Request): IstekSinifi {
  switch (istek.method) {
    case "mcp":
      return MCP_ISTEK_SINIFI[istek.params.request.kind];
    case "memory":
      return HAFIZA_ISTEK_SINIFI[istek.params.request.ask];
    case "board":
      return PANO_ISTEK_SINIFI[istek.params.request.kind];
    case "room":
      return ODA_ISTEK_SINIFI[istek.params.request.ask];
    case "merge":
      return KUYRUK_ISTEK_SINIFI[istek.params.request.kind];
    case "routines":
      return RUTIN_ISTEK_SINIFI[istek.params.request.kind];
    case "recipes":
      return TARIF_ISTEK_SINIFI[istek.params.request.kind];
    case "browser":
      return TARAYICI_ISTEK_SINIFI[istek.params.request.kind];
    case "logins":
      return KASA_ISTEK_SINIFI[istek.params.request.kind];
    case "triggers":
      return TETIK_ISTEK_SINIFI[istek.params.request.kind];
    case "plugins":
      return EKLENTI_ISTEK_SINIFI[istek.params.request.kind];
    case "later_messages":
      return SONRA_ISTEK_SINIFI[istek.params.request.kind];
    case "phones":
      return TELEFON_ISTEK_SINIFI[istek.params.request.do];
    default:
      return ISTEK_SINIFI[istek.method];
  }
}

type Siniflar = typeof ISTEK_SINIFI;
/** The requests that change something and that a command may still make. */
export type DegistirenIstek = {
  [Ad in keyof Siniflar]: Siniflar[Ad] extends "degistirir" ? Ad : never;
}[keyof Siniflar];

/** The groups of the shortcuts page. */
export const KOMUT_GRUPLARI = ["genel", "gorunum", "oturum", "ayarlar"] as const;
export type KomutGrubu = (typeof KOMUT_GRUPLARI)[number];

/** Where the same command stands as a button or a menu entry. */
export type KomutYeri =
  | "kenar"
  | "menu"
  | "oturumMenusu"
  | "baslik"
  | "cevapAlti"
  | "yeniOturum"
  | "duzen"
  | "bolmeMenusu"
  | "ayarlar"
  | "ayarlarVeOda";

export interface KomutTanimi {
  grup: KomutGrubu;
  simge: SimgeAdi;
  /** `null` keeps it out of the palette: it opens the palette, or needs a digit. */
  yer: KomutYeri | null;
  kisayol?: Kisayol;
  /** What it changes in the core. A request that gives a permission does not fit here. */
  degistirir?: readonly DegistirenIstek[];
}

/** Turns the name of an approval into an error of the type checker. */
type OnaysizKomutlar<T> = { [Ad in keyof T]: Ad extends OnayEylemi ? never : KomutTanimi };

export function komutlariKaydet<const T extends Record<string, KomutTanimi>>(
  komutlar: T & OnaysizKomutlar<T>,
): T {
  return komutlar;
}

const ctrl = (tus: string): Kisayol => ({ ctrl: true, alt: false, shift: false, tus });
const ctrlShift = (tus: string): Kisayol => ({ ...ctrl(tus), shift: true });

/** Every command of Phoenix, in the order the palette and the shortcuts page list them. */
export const KOMUTLAR = komutlariKaydet({
  "yeni-oturum": { grup: "genel", simge: "plus", yer: "kenar", kisayol: ctrl("n") },
  ara: { grup: "genel", simge: "search", yer: "kenar", kisayol: ctrl("k") },
  "komut-paleti": { grup: "genel", simge: "komut", yer: null, kisayol: ctrlShift("p") },
  ayarlar: { grup: "genel", simge: "gear", yer: "kenar", kisayol: ctrl(",") },
  "klasor-sec": { grup: "genel", simge: "folder", yer: "kenar" },
  "projesiz-oturum": {
    grup: "genel",
    simge: "plus",
    yer: "yeniOturum",
    degistirir: ["scratch_folder"],
  },
  "sohbet-aktar": { grup: "genel", simge: "liste", yer: "menu" },

  "kontrol-odasi": { grup: "gorunum", simge: "grid", yer: "baslik", kisayol: ctrlShift("k") },
  "sohbete-don": { grup: "gorunum", simge: "chat", yer: "ayarlarVeOda" },
  vault: { grup: "gorunum", simge: "note", yer: "kenar" },
  "duzen-1": { grup: "gorunum", simge: "bolme1", yer: "duzen" },
  "duzen-2": { grup: "gorunum", simge: "bolme2", yer: "duzen" },
  "duzen-4": { grup: "gorunum", simge: "bolme4", yer: "duzen" },
  "duzen-6": { grup: "gorunum", simge: "bolme6", yer: "duzen" },
  "bolmeye-gec": { grup: "gorunum", simge: "bolme2", yer: null, kisayol: ctrl(RAKAM) },
  "bolme-kapat": { grup: "gorunum", simge: "x", yer: "bolmeMenusu", kisayol: ctrl("w") },
  "bolme-tek-basina": { grup: "gorunum", simge: "tekbasina", yer: "bolmeMenusu" },
  "bolme-degistir": { grup: "gorunum", simge: "degis", yer: "bolmeMenusu" },

  degisiklikler: { grup: "oturum", simge: "edit", yer: "oturumMenusu" },
  "kontrol-noktalari": { grup: "oturum", simge: "saat", yer: "oturumMenusu" },
  onizleme: { grup: "oturum", simge: "globe", yer: "oturumMenusu" },
  terminal: { grup: "gorunum", simge: "term", yer: "baslik", kisayol: ctrlShift("t") },
  "oturum-agaci": { grup: "oturum", simge: "catal", yer: "oturumMenusu" },
  catalla: { grup: "oturum", simge: "catal", yer: "cevapAlti", degistirir: ["fork_session"] },
  devret: { grup: "oturum", simge: "devret", yer: "baslik" },
  "once-plan": {
    grup: "oturum",
    simge: "liste",
    yer: "oturumMenusu",
    degistirir: ["set_plan_gate"],
  },
  "once-plan-kapat": {
    grup: "oturum",
    simge: "liste",
    yer: "oturumMenusu",
    degistirir: ["set_plan_gate"],
  },
  "tasi-claude": { grup: "oturum", simge: "arrow", yer: "oturumMenusu" },
  "tasi-codex": { grup: "oturum", simge: "arrow", yer: "oturumMenusu" },
  "tasi-gemini": { grup: "oturum", simge: "arrow", yer: "oturumMenusu" },
  "listeden-kaldir": {
    grup: "oturum",
    simge: "x",
    yer: "oturumMenusu",
    degistirir: ["remove_session", "remove_agent_session"],
  },

  "ayar-ajanlar": { grup: "ayarlar", simge: "bot", yer: "ayarlar" },
  "ayar-kurallar": { grup: "ayarlar", simge: "book", yer: "ayarlar" },
  "ayar-hesaplar": { grup: "ayarlar", simge: "key", yer: "ayarlar" },
  "ayar-komutlar": { grup: "ayarlar", simge: "term", yer: "ayarlar" },
  "ayar-mcp": { grup: "ayarlar", simge: "fis", yer: "ayarlar" },
  "ayar-eklentiler": { grup: "ayarlar", simge: "parca", yer: "ayarlar" },
  "ayar-ada": { grup: "ayarlar", simge: "island", yer: "ayarlar" },
  "ayar-vault": { grup: "ayarlar", simge: "note", yer: "ayarlar" },
  "ayar-hafiza": { grup: "ayarlar", simge: "hafiza", yer: "ayarlar" },
  "ayar-gorunum": { grup: "ayarlar", simge: "palette", yer: "ayarlar" },
  "ayar-guvenlik": { grup: "ayarlar", simge: "lock", yer: "ayarlar" },
  "ayar-tetikleyiciler": { grup: "ayarlar", simge: "simsek", yer: "ayarlar" },
  "ayar-yedek": { grup: "ayarlar", simge: "yedek", yer: "ayarlar" },
  "ayar-kisayollar": { grup: "ayarlar", simge: "kbd", yer: "ayarlar" },
  "ayar-hakkinda": { grup: "ayarlar", simge: "info", yer: "ayarlar" },
});

export type KomutKimligi = keyof typeof KOMUTLAR;
export const KOMUT_KIMLIKLERI = Object.keys(KOMUTLAR) as KomutKimligi[];

type Kayitlar = typeof KOMUTLAR;
/** The commands that have a line in the palette. */
export type PaletKomutu = {
  [Ad in KomutKimligi]: Kayitlar[Ad]["yer"] extends null ? never : Ad;
}[KomutKimligi];

export function paletteMi(kimlik: KomutKimligi): kimlik is PaletKomutu {
  return KOMUTLAR[kimlik].yer !== null;
}

export const PALET_KOMUTLARI = KOMUT_KIMLIKLERI.filter(paletteMi);

export function komutTanimi(kimlik: KomutKimligi): KomutTanimi {
  return KOMUTLAR[kimlik];
}
