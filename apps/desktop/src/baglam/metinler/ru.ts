import type { BaglamMetinleri } from "./tr";

export const ru: BaglamMetinleri = {
  baslik: "Контекст",
  kullanilmis: (n: number) => `Занято ${n}%`,
  olculmedi: "Контекст ещё не измерен.",
  yeniSohbet: "Когда чат начнётся, здесь будет видно, насколько заполнен контекст.",
  dokumYok: (ajan: string) => `${ajan} не сообщает, чем заполнен контекст.`,
  esige: (n: string) => `До автоматического сжатия: ${n} токенов`,
  esik: "Порог автосжатия",
  esikOtomatik: "Автоматически",
  esikAciklama:
    "Чем ниже значение, тем меньше расходуется лимит: агент раньше обобщает старые сообщения. Действует для всех чатов.",
  sikistir: "Сжать чат",
  sikistirilamadi: "Не удалось сжать чат; он продолжается как прежде.",
  sikistirildi: "Контекст сжат",
  sonradan: "загружается по необходимости",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "Системный промпт",
    system_tools: "Системные инструменты",
    mcp_tools: "Инструменты MCP",
    mcp_instructions: "Инструкции серверов MCP",
    custom_agents: "Свои агенты",
    memory_files: "Файлы памяти",
    skills: "Навыки",
    messages: "Сообщения",
    autocompact_buffer: "Резерв для сжатия",
    free_space: "Свободно",
  },
};
