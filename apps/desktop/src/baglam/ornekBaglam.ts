import type { ContextPartKind } from "../protokol/uretilen/ContextPartKind";
import { olcumden } from "./dokum";

const parca = (id: string, tokens: number, kind: ContextPartKind = "used") => ({
  id,
  name: id,
  tokens,
  kind,
});
const oge = (name: string, from: string, tokens: number) => ({ name, from, tokens });

/** A long chat with every part and list, for the design's page. */
export const ORNEK_BAGLAM = olcumden(
  {
    usage: { used_tokens: 662_400, window_tokens: 1_000_000 },
    compacts_at_tokens: 967_000,
    parts: [
      parca("system_prompt", 4_100),
      parca("system_tools", 29_200),
      parca("mcp_tools", 41_800),
      parca("mcp_instructions", 3_000),
      parca("custom_agents", 5_900),
      parca("memory_files", 6_700),
      parca("skills", 11_900),
      parca("messages", 559_800),
      parca("mcp_tools_deferred", 127_700, "deferred"),
      parca("system_tools_deferred", 25_400, "deferred"),
      parca("autocompact_buffer", 33_000, "buffer"),
      parca("free_space", 304_600, "free"),
    ],
    lists: {
      mcp_tools: [
        oge("search_code_symbols_across_every_repository", "kod-arama", 2_400),
        oge("open_page", "tarayici", 1_310),
        oge("list_tables", "veritabani", 480),
      ],
      memory_files: [
        oge("C:/Projeler/kelime-oyunu/CLAUDE.md", "Project", 4_200),
        oge("~/.claude/CLAUDE.md", "User", 2_500),
      ],
      agents: [oge("inceleyici", "projectSettings", 410)],
      skills: [oge("test-yazma", "userSettings", 96), oge("temiz-kod", "userSettings", 88)],
    },
  },
  null,
);
