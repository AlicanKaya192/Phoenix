import type { CanliMetinleri } from "./tr";

export const ko: CanliMetinleri = {
  ad: "실시간 코드와 결과",
  kod: "코드",
  sonuc: "결과",
  gizle: "숨기기",
  onceki: "이전",
  sonraki: "다음",
  kodYok: "에이전트가 파일을 쓰면 코드가 여기에 나타납니다.",
  sonucYok:
    "에이전트가 명령을 실행하면 결과가 여기에 나타납니다. 모델 학습의 수치는 선으로 그려집니다.",
  calisiyor: "실행 중…",
  ciktiYok: "출력 없이 끝났습니다.",
  olcum: (ad, sayi) => `${ad}, 값 ${sayi}개`,
};
