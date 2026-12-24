import type { OneriMetinleri } from "./tr";

export const ko: OneriMetinleri = {
  baslik: (ad) => `스킬 제안: ${ad}`,
  ne: "에이전트가 끝난 작업에서 방법을 정리했습니다. 추가하지 않으면 아무것도 저장되지 않습니다.",
  incele: "검토",
  kapat: "내용 닫기",
  yokSay: "무시",
  ekle: "Phoenix에 추가",
  eklendi: "추가됨",
  yokSayildi: "무시함",
  eklenemedi: "스킬이 추가되지 않았습니다",
  grup: "스킬 제안",
  ayar: "에이전트가 스킬을 제안하도록 허용",
  ayarAciklama:
    "Claude, Codex, Gemini가 끝난 작업에서 다시 쓸 만한 방법을 찾으면 대화에 카드로 보여 줍니다. 추가하기 전에는 아무것도 저장되지 않습니다. 앞으로 시작하는 대화에 적용됩니다.",
};
