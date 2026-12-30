import type { SeslenmeMetinleri } from "./tr";

export const ko: SeslenmeMetinleri = {
  kime: "누구를 부를까요",
  onaGider: "마지막 답변과 입력한 내용이 전달됩니다",
  onunlaBaslar: "이 에이전트로 시작합니다",
  hazirDegil: (ad: string) =>
    `${ad}을(를) 지금 사용할 수 없습니다. 설정 › 계정 및 모델에서 연결할 수 있습니다.`,
  turSuruyor: "다른 에이전트를 부르려면 이 턴이 끝날 때까지 기다리세요.",
  eklerGitmez: "이미지와 파일은 다른 에이전트에게 전달되지 않습니다. 제거한 뒤 다시 보내세요.",
};
