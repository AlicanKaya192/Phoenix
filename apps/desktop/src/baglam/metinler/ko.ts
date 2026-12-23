import type { BaglamMetinleri } from "./tr";

export const ko: BaglamMetinleri = {
  baslik: "컨텍스트",
  kullanilmis: (n: number) => `${n}% 사용됨`,
  olculmedi: "아직 컨텍스트를 측정하지 않았습니다.",
  yeniSohbet: "대화를 시작하면 컨텍스트가 얼마나 찼는지 여기에 표시됩니다.",
  dokumYok: (ajan: string) => `${ajan}은(는) 컨텍스트가 무엇으로 채워졌는지 알려 주지 않습니다.`,
  esige: (n: string) => `자동 압축까지 ${n} 토큰`,
  esik: "자동 압축 기준",
  esikOtomatik: "자동",
  esikAciklama:
    "값이 낮을수록 사용 한도를 덜 씁니다. 에이전트가 이전 메시지를 더 일찍 요약합니다. 모든 대화에 적용됩니다.",
  sikistir: "대화 압축",
  sikistirilamadi: "대화를 압축하지 못했습니다. 이전처럼 계속됩니다.",
  sikistirildi: "컨텍스트를 압축했습니다",
  sonradan: "필요할 때 불러옴",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "시스템 프롬프트",
    system_tools: "시스템 도구",
    mcp_tools: "MCP 도구",
    mcp_instructions: "MCP 서버 지침",
    custom_agents: "사용자 지정 에이전트",
    memory_files: "메모리 파일",
    skills: "스킬",
    messages: "메시지",
    autocompact_buffer: "압축용 여유 공간",
    free_space: "빈 공간",
  },
};
