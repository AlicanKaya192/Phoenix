import type { TerminalMetinleri } from "./tr";

export const ko: TerminalMetinleri = {
  terminal: "터미널",
  yeni: "새 터미널",
  sekmeyiKapat: (ad) => `${ad} 터미널 닫기`,
  kapat: "터미널 닫기",
  yukseklik: "터미널 높이",
  gormez: "에이전트는 이 터미널을 보거나 입력할 수 없습니다",
  uzaktanAcilmaz:
    "이 창에서만 사용할 수 있으며 휴대폰이나 다른 컴퓨터에서는 열리지 않습니다. Phoenix의 키는 터미널에 전달되지 않습니다.",
  aciliyor: "터미널을 여는 중…",
  acilamadi: "터미널을 열 수 없습니다.",
  secili: (satir) => `${satir}줄 선택됨`,
  maskelenir: "비밀처럼 보이는 값은 가린 뒤 추가합니다.",
  sohbetYok: "추가하려면 입력할 수 있는 채팅을 여세요.",
  cokUzun: "선택한 내용이 너무 깁니다. 더 적게 선택하세요.",
  dolu: "메시지에 더 넣을 자리가 없습니다. 먼저 인용을 하나 지우세요.",
  vazgec: "취소",
  mesajaEkle: "메시지에 추가",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "메시지에 추가했습니다."
      : `메시지에 추가했습니다. 비밀처럼 보이는 값 ${gizlenen}개를 가렸습니다.`,
  eklenemedi: "메시지에 추가하지 못했습니다.",
  kapatilsinMi: "터미널을 닫을까요?",
  calisiyor: "아직 실행 중인 프로그램이 있습니다:",
  durdur: "프로그램을 멈추고 닫기",
  gizle: "패널을 숨기고 계속 실행",
  uygula: "적용",
};
