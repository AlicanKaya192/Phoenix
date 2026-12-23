import type { BaglamMetinleri } from "./tr";

export const ptBR: BaglamMetinleri = {
  baslik: "Contexto",
  kullanilmis: (n: number) => `${n}% usado`,
  olculmedi: "O contexto ainda não foi medido.",
  yeniSohbet: "Quando a conversa começar, você verá aqui o quanto o contexto está cheio.",
  dokumYok: (ajan: string) => `${ajan} não informa o que ocupa o contexto.`,
  esige: (n: string) => `Faltam ${n} tokens para a compactação automática`,
  esik: "Compactar automaticamente em",
  esikOtomatik: "Automático",
  esikAciklama:
    "Um valor menor consome menos do seu limite; o agente resume as mensagens antigas mais cedo. Vale para todas as conversas.",
  sikistir: "Compactar a conversa",
  sikistirilamadi: "Não foi possível compactar a conversa; ela continua como antes.",
  sikistirildi: "Contexto compactado",
  sonradan: "carregado quando necessário",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "Prompt do sistema",
    system_tools: "Ferramentas do sistema",
    mcp_tools: "Ferramentas MCP",
    mcp_instructions: "Instruções dos servidores MCP",
    custom_agents: "Agentes personalizados",
    memory_files: "Arquivos de memória",
    skills: "Skills",
    messages: "Mensagens",
    autocompact_buffer: "Reservado para compactar",
    free_space: "Espaço livre",
  },
};
