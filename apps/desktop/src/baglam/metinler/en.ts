import type { BaglamMetinleri } from "./tr";

export const en: BaglamMetinleri = {
  baslik: "Context",
  kullanilmis: (n: number) => `${n}% used`,
  olculmedi: "The context has not been measured yet.",
  yeniSohbet: "Once the chat starts, you see here how full its context is.",
  dokumYok: (ajan: string) => `${ajan} does not say what fills its context.`,
  esige: (n: string) => `${n} tokens until it is summed up`,
  esik: "Compact automatically at",
  esikOtomatik: "Automatic",
  esikAciklama:
    "A lower value uses less of your limit; the agent sums older messages up sooner. It holds for every chat.",
  sikistir: "Compact the chat",
  sikistirilamadi: "The chat could not be compacted; it goes on as before.",
  sikistirildi: "Context compacted",
  sonradan: "loaded when needed",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "System prompt",
    system_tools: "System tools",
    mcp_tools: "MCP tools",
    mcp_instructions: "MCP server instructions",
    custom_agents: "Custom agents",
    memory_files: "Memory files",
    skills: "Skills",
    messages: "Messages",
    autocompact_buffer: "Kept for compacting",
    free_space: "Free space",
  },
};
