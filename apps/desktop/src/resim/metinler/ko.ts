import type { ResimMetinleri } from "./tr";

export const ko: ResimMetinleri = {
  baslik: "스크린샷",
  ayar: "메시지에 스크린샷 추가",
  aciklama: "입력 상자에 버튼이 생기며, 고른 창 하나의 그림이 메시지에 추가됩니다.",
  uyari:
    "창에 보이는 비밀 정보가 에이전트에게 전달될 수 있습니다. 먼저 직접 확인하며, 보내기 전에는 어떤 에이전트도 받지 않고 Phoenix도 보관하지 않습니다.",
  ekle: "스크린샷 추가",
  pencereler: "어떤 창인가요?",
  bakiliyor: "창을 확인하는 중…",
  pencereYok: "캡처할 수 있는 열린 창이 없습니다.",
  desteklenmiyor: "이 시스템에서는 아직 스크린샷을 찍을 수 없습니다.",
  alinamadi: "이 창을 캡처하지 못했습니다. 열려 있고 최소화되지 않았는지 확인하세요.",
  yerelOlmaz: "로컬 모델에는 그림을 보낼 수 없습니다.",
  buyut: "크게 보기",
  cikar: "빼기",
  onizleme: "에이전트가 받을 그림",
  kapat: "닫기",
  gonderilmedi: "그림이 더 이상 없어 메시지를 보내지 않았습니다. 빼고 다시 추가하세요.",
  dolu: "메시지 하나에 그림은 최대 4개입니다.",
  gonderilen: (n) => `스크린샷 ${n}개`,
};
