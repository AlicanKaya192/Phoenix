import type { BaglamMetinleri } from "./tr";

export const zh: BaglamMetinleri = {
  baslik: "上下文",
  kullanilmis: (n: number) => `已使用 ${n}%`,
  olculmedi: "尚未测量上下文。",
  yeniSohbet: "对话开始后，这里会显示上下文的占用情况。",
  dokumYok: (ajan: string) => `${ajan} 未说明其上下文的构成。`,
  esige: (n: string) => `距自动压缩还有 ${n} 个 token`,
  esik: "自动压缩阈值",
  esikOtomatik: "自动",
  esikAciklama: "数值越低，消耗的用量越少；代理会更早总结旧消息。对所有对话生效。",
  sikistir: "压缩对话",
  sikistirilamadi: "无法压缩对话；对话将照旧继续。",
  sikistirildi: "上下文已压缩",
  sonradan: "按需加载",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "系统提示词",
    system_tools: "系统工具",
    mcp_tools: "MCP 工具",
    mcp_instructions: "MCP 服务器说明",
    custom_agents: "自定义代理",
    memory_files: "记忆文件",
    skills: "技能",
    messages: "消息",
    autocompact_buffer: "为压缩预留",
    free_space: "可用空间",
  },
};
