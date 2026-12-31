import type { ChatSource } from "../protokol/uretilen/ChatSource";

/** The programs chats are brought from, by their own names. */
export const KAYNAK_ADLARI: Record<ChatSource, string> = {
  claude_code: "Claude Code",
  codex: "Codex",
  antigravity: "Antigravity",
  chat_gpt: "ChatGPT",
  claude_app: "claude.ai",
};
