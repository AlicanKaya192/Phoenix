import type { YerelMetinleri } from "./tr";

export const ko: YerelMetinleri = {
  ad: "로컬",
  urun: "로컬 모델",
  burada: "이 컴퓨터",
  acikModel: (n) => `모델 ${n}개 켜짐`,
  kotaYok: "한도 없음",
  modelVeSunucu: (n, sunucular) => `모델 ${n}개 · ${sunucular}`,
  bulunamadiKisa: "모델을 찾지 못함",
  kapaliKisa: "검색 꺼짐",
  acikYokKisa: "켜진 모델 없음",
  araniyor: "찾는 중",
  bulunamadi: "로컬 모델을 찾지 못했습니다",
  bulunamadiAciklama:
    "Phoenix는 이 컴퓨터(127.0.0.1)만 확인합니다: Ollama, LM Studio, llama.cpp, vLLM, Jan. 서버를 시작한 뒤 다시 검색하세요.",
  kapali: "로컬 모델 검색이 꺼져 있습니다",
  kapaliDurum: "꺼짐",
  kapaliAciklama:
    "아직 어떤 서버도 확인하지 않았습니다. 켜면 이 컴퓨터(127.0.0.1)의 서버만 확인합니다.",
  ara: "로컬 모델 찾기",
  acikYok: "켜진 로컬 모델이 없습니다",
  acikYokAciklama: (n) =>
    `모델 ${n}개를 찾았습니다. 사용할 모델을 켜세요. 켜지 않은 모델에는 아무것도 보내지 않습니다.`,
  modelSec: "모델 선택",
  bulundu: (n) => `모델 ${n}개 찾음`,
  kartBulunamadi: "Ollama와 LM Studio가 모두 실행 중이 아닙니다. 이 컴퓨터의 서버만 확인합니다.",
  hazirMetni:
    "Phoenix는 작성한 내용을 이 컴퓨터의 서버에만 보냅니다. 모델은 대화만 하고 도구를 쓰지 않습니다.",
  basla: "로컬 모델로 시작",
  ipucu: (proje) => `${proje} · 대화 전용, 도구 없음 · Enter로 보내기`,
  kullanilamiyor: "이 로컬 모델은 켜져 있지 않습니다. 계정 및 모델 페이지에서 켤 수 있습니다.",
  ucretsiz: "로컬 모델은 무료입니다",
  bildirimler: {
    server_unreachable:
      "모델 서버가 응답하지 않습니다. 서버를 시작하고 메시지를 다시 보내세요. 세션은 열린 채로 있습니다.",
    model_missing: "서버는 실행 중이지만 이 모델을 더 이상 제공하지 않습니다.",
    refused: "서버가 요청을 거부했습니다. 모델이 메모리에 들어가지 않을 수 있습니다.",
    cut_short: "답변이 끝나기 전에 연결이 끊겼습니다. 받은 부분은 위에 있습니다.",
    unreadable: "서버가 읽을 수 없는 내용을 보냈습니다. 답변이 여기서 끊겼습니다.",
    empty: "모델이 빈 답변을 했습니다.",
    length_limit: "답변이 길이 제한에서 잘렸습니다. 이어서 답하도록 요청할 수 있습니다.",
    context_full: "이 메시지만으로도 모델이 받을 수 있는 길이를 넘습니다. 줄여서 다시 보내세요.",
    history_shortened:
      "대화가 모델에 다 들어가지 않아 가장 오래된 메시지는 이 답변에 반영되지 않았습니다.",
    tool_call_ignored:
      "모델이 도구를 쓰려고 했습니다. 로컬 모델은 도구를 쓸 수 없어 아무것도 실행하지 않았습니다.",
  },
};
