import type { GozlemciMetinleri } from "./tr";

export const ko: GozlemciMetinleri = {
  baslik: "감시 에이전트",
  ayar: "두 번째 모델이 도구 호출을 지켜보게 하기",
  aciklama: "의심스러운 것이 보이면 채팅에 경고를 씁니다.",
  modelYok: "먼저 모델을 선택하세요.",
  model: "모델",
  modelAciklama:
    "로컬 모델을 쓰면 아무것도 이 컴퓨터 밖으로 나가지 않습니다. Codex와 Gemini는 도구 없이 질문할 수 없어 선택할 수 없습니다.",
  yerelYok: "설정에서 켠 로컬 모델은 여기에도 표시됩니다.",
  claude: "Claude Haiku",
  not: "경고만 합니다. 허용하지도, 명령을 멈추지도 않습니다. 모델에는 최근 메시지와 도구 호출이 전달되며, 비밀 정보는 가려지고 도구의 출력은 보내지 않습니다.",
  sinir: "Claude에는 하루 최대 200번 질문합니다.",
  politika: "정책이 감시를 끕니다.",
  degismedi: "감시 설정이 변경되지 않았습니다",
  okunamadi: "감시 설정을 읽을 수 없습니다",
  sorun: {
    no_model: "먼저 모델을 선택하세요.",
    model_not_allowed: "이 모델이 켜져 있지 않거나 제공업체가 허용되지 않습니다.",
    locked_by_policy: "이 컴퓨터의 정책 파일이 이를 허용하지 않습니다.",
  },
  uyari: {
    baslik: "Claude로 감시를 켤까요?",
    ne: "에이전트가 일하는 동안 Claude Haiku가 하는 일을 보고 경고합니다.",
    risk: "도구 호출과 최근 메시지가 별도의 모델로 전송됩니다. Codex와 Gemini 채팅도 포함되며, 사용량은 Claude 계정에서 차감됩니다.",
    koruma: "보호",
    korumalar: [
      "텍스트는 먼저 비밀 정보 검사를 거칩니다.",
      "도구의 출력은 보내지 않으며, 호출 안의 긴 텍스트는 잘립니다.",
      "감시는 아무것도 허용하거나 멈출 수 없습니다.",
    ],
    vazgec: "취소",
    ac: "그래도 켜기",
    kapat: "닫기",
  },
  kart: "감시 경고",
  kartNotu: (model) => `${model} · 경고일 뿐이며 작업은 멈추지 않았습니다`,
  bakamadi: {
    no_answer: "감시가 이 작업을 볼 수 없었습니다: 모델이 읽을 수 있는 답을 주지 않았습니다.",
    day_limit: "감시가 이 작업을 볼 수 없었습니다: 오늘의 Claude 질문 200번을 모두 썼습니다.",
    model_gone: "감시가 이 작업을 볼 수 없었습니다: 선택한 로컬 모델이 더 이상 켜져 있지 않습니다.",
  },
};
