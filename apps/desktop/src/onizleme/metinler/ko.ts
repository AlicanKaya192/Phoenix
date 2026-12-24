import type { OnizlemeMetinleri } from "./tr";

export const ko: OnizlemeMetinleri = {
  onizleme: "미리보기",
  adres: "주소",
  yenile: "새로고침",
  kapat: "미리보기 닫기",
  yerel: "로컬",
  dis: "외부",
  kip: "미리보기 모드",
  gezin: "탐색",
  tasarim: "디자인",
  bosBaslik: "서버 주소를 입력하세요",
  bosAciklama:
    "이 컴퓨터의 페이지만 묻지 않고 열립니다. 페이지가 외부에서 불러오는 것(글꼴, 이미지)은 묻지 않습니다.",
  sec: "페이지에서 요소를 클릭하세요.",
  secilen: "선택한 요소",
  disMetin: "외부에서 온 텍스트 · 에이전트에 데이터로 전달",
  istek: "무엇을 바꿀까요?",
  nasilGider: "작성한 내용은 메시지로, 요소의 텍스트는 데이터로 전달됩니다.",
  sohbetYok: "보내려면 대화를 여세요.",
  ayri: "미리보기는 따로 실행되며 Phoenix의 파일과 권한에 접근할 수 없습니다.",
  disBaslik: "외부 주소를 열까요?",
  disAciklama: "미리보기가 이 컴퓨터 밖의 주소로 이동하려고 합니다:",
  disUyari:
    "사이트가 방문 사실과 이 컴퓨터의 IP 주소를 보게 됩니다. 허용은 이 사이트와 이 미리보기에만 적용됩니다.",
  vazgec: "취소",
  ac: "열기",
  politikaKapali: "이 컴퓨터의 정책 파일이 외부 주소를 막고 있습니다.",
  acilmaz:
    "이 주소는 미리보기에서 열리지 않습니다. http와 https 페이지만 열리며 Phoenix 자체 주소는 열리지 않습니다.",
  acilamadi: "미리보기를 열 수 없습니다.",
  gonderilemedi: "메시지를 보내지 못했습니다. 작성한 내용은 그대로 있습니다.",
  anlat: (ajan) => (ajan === null ? "에이전트에게 전달" : `${ajan}에게 전달`),
};
