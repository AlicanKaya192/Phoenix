import type { Event } from "./uretilen/Event";

type EventType = Event["type"];

// The compiler rejects this table when an event type is added to or removed
// from the generated bindings, so it cannot drift from the Rust side.
const KNOWN_EVENT_TYPES: Record<EventType, true> = {
  chat_taken_over: true,
  session_started: true,
  note_answered: true,
  note_saved: true,
  opened_under: true,
  in_container: true,
  run_by_routine: true,
  spoken_to: true,
  written_by_bridge: true,
  answered_beside: true,
  computer_apps: true,
  computer_pointed: true,
  model_chosen: true,
  model_left_to_agent: true,
  effort_chosen: true,
  model_changed: true,
  agent_changed: true,
  model_routed: true,
  definition_chosen: true,
  user_message: true,
  assistant_text: true,
  assistant_typing: true,
  session_deleted: true,
  session_marked: true,
  local_reply_notice: true,
  mcp_servers_failed: true,
  tool_started: true,
  tool_finished: true,
  progress_updated: true,
  app_shown: true,
  memory_proposed: true,
  past_sessions_read: true,
  permission_requested: true,
  permission_resolved: true,
  secret_requested: true,
  secret_resolved: true,
  question_asked: true,
  question_answered: true,
  plan_gate_changed: true,
  plan_proposed: true,
  plan_resolved: true,
  plan_step_finished: true,
  settings_drafted: true,
  skill_suggested: true,
  watcher_warned: true,
  watcher_missed: true,
  skill_suggestion_settled: true,
  agent_suggested: true,
  agent_suggestion_settled: true,
  skill_source_suggested: true,
  skill_source_read: true,
  skill_source_settled: true,
  settings_draft_settled: true,
  quota_updated: true,
  quota_reached: true,
  tokens_spent: true,
  turn_finished: true,
  context_measured: true,
  context_compacted: true,
  agent_state_changed: true,
  message_queued: true,
  message_dequeued: true,
  repeated_tool_call: true,
  turn_waiting: true,
  agent_quiet: true,
  agent_lost: true,
  agent_reconnected: true,
  agent_not_reconnected: true,
  interrupted_settled: true,
  pictures_sent: true,
  turn_continued: true,
  agent_suspended: true,
  agent_resumed: true,
  handoff_sent: true,
  handoff_received: true,
  conversation_received: true,
  card_received: true,
  room_received: true,
  thread_of: true,
  thread_started: true,
  thread_answered: true,
  document_written: true,
  session_forked: true,
  fork_copied: true,
  agent_turn: true,
  handoff_delivered: true,
  handoff_failed: true,
  session_ended: true,
};

function isKnownEventType(type: unknown): type is EventType {
  return typeof type === "string" && Object.hasOwn(KNOWN_EVENT_TYPES, type);
}

/** Where an event sits in its session's log, and the event if it is known. */
export interface EventEnvelope {
  seq: number;
  session_id: string;
  /** `null` for an event type this version does not know. */
  event: Event | null;
}

/**
 * Reads one decoded event.
 *
 * An unknown event type still has a place in the log, so a reader that keeps
 * track of sequence numbers can move past it. A value that is not an event
 * at all throws.
 */
export function readEvent(value: unknown): EventEnvelope {
  if (typeof value !== "object" || value === null) {
    throw new TypeError("event is not a JSON object");
  }
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.seq !== "number" || typeof candidate.session_id !== "string") {
    throw new TypeError("event has no sequence number or session");
  }
  return {
    seq: candidate.seq,
    session_id: candidate.session_id,
    event: isKnownEventType(candidate.type) ? (value as Event) : null,
  };
}

/**
 * Reads one line of an event stream.
 *
 * Returns `null` for an event type this version does not know, so the caller
 * can skip it and carry on with the next line. A line that is not an event
 * at all throws.
 */
export function readEventLine(line: string): Event | null {
  return readEvent(JSON.parse(line)).event;
}
