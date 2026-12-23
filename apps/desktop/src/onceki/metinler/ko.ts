import type { OncekiMetinleri } from "./tr";

export const ko: OncekiMetinleri = {
  sordu: "이전 세션에 물어봤습니다",
  saltOkur: "읽기 전용",
  bulunamadi: "이 단어들이 있는 다른 세션이 없습니다.",
  veri: "이전 세션의 텍스트 · 데이터",
  maskelendi: (n) => `가린 비밀: ${n}`,
  maske: "가려짐",
  sen: "내가 쓴 글",
  arac: "이전 세션에 물어봄",
  ayar: "에이전트가 이전 세션에 물어볼 수 있게 하기",
  ayarAciklama:
    "에이전트가 같은 프로젝트의 다른 세션에서 짧은 부분을 읽습니다. 그 대화가 다른 제공업체와 이루어졌더라도 묻는 에이전트의 제공업체로 전송됩니다. 비밀은 가려집니다.",
  denetim: "이전 세션 열림",
};
