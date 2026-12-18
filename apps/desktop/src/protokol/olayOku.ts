import type { Event } from "./uretilen/Event";

type EventType = Event["type"];

// The compiler rejects this table when an event type is added to or removed
// from the generated bindings, so it cannot drift from the Rust side.
const KNOWN_EVENT_TYPES: Record<EventType, true> = {
  session_started: true,
  user_message: true,
  assistant_text: true,
  tool_started: true,
  tool_finished: true,
  permission_requested: true,
  permission_resolved: true,
  quota_updated: true,
  turn_finished: true,
  agent_state_changed: true,
  message_queued: true,
  message_dequeued: true,
  repeated_tool_call: true,
  session_ended: true,
};

function isKnownEventType(type: unknown): type is EventType {
  return typeof type === "string" && Object.hasOwn(KNOWN_EVENT_TYPES, type);
}

/**
 * Reads one line of an event stream.
 *
 * Returns `null` for an event type this version does not know, so the caller
 * can skip it and carry on with the next line. A line that is not an event
 * at all throws.
 */
export function readEventLine(line: string): Event | null {
  const parsed: unknown = JSON.parse(line);
  if (typeof parsed !== "object" || parsed === null) {
    throw new TypeError("event line is not a JSON object");
  }
  const candidate = parsed as Record<string, unknown>;
  if (typeof candidate.seq !== "number" || typeof candidate.session_id !== "string") {
    throw new TypeError("event line has no sequence number or session");
  }
  return isKnownEventType(candidate.type) ? (parsed as Event) : null;
}
