import type { KurulumMetinleri } from "./tr";

export const ko: KurulumMetinleri = {
  ekleme: "추가 안 함",
  eklendi: "추가됨",
  eklenmedi: "추가 안 됨",
  ajan: {
    baslik: (ad) => `에이전트 제안: ${ad}`,
    model: "모델",
    yetkiler: "권한",
    sec: "모델과 권한을 여기서 고르세요. 나중에 설정 › 에이전트에서도 바꿀 수 있습니다.",
    nerede: "설정 › 에이전트에 있습니다. 거기서 바꾸거나 삭제할 수 있습니다.",
    roluAc: "소개 전체 보기",
    roluKapat: "소개 닫기",
    ekle: "추가",
    eklenemedi: "에이전트가 추가되지 않았습니다",
    adAlinmis: "같은 이름의 에이전트가 이미 있습니다.",
  },
  kaynak: {
    baslik: "GitHub의 스킬",
    sor: "에이전트가 이 주소의 스킬을 보려고 합니다. 보기를 누르기 전에는 Phoenix가 연결하지 않습니다.",
    bak: "보기",
    bakma: "보지 않기",
    yenidenBak: "다시 보기",
    bakiliyor: "Phoenix가 이 주소의 스킬을 확인하고 있습니다…",
    uyari:
      "다른 사람이 쓴 것이고 아무도 확인하지 않았습니다. 에이전트는 추가한 스킬의 내용을 따르므로 먼저 내용을 읽으세요.",
    yok: "이 주소에는 스킬이 없습니다.",
    ulasilamadi: "주소에 연결할 수 없습니다. 저장소가 공개되어 있어야 합니다. 연결도 확인하세요.",
    zatenVar: "이미 있음",
    gosterilemiyor:
      "내용의 일부가 그대로 표시되지 않습니다. 가려진 예시 비밀번호이거나 보이지 않는 문자일 수 있습니다. 그래도 추가할 수 있습니다.",
    disarida: (n) =>
      `여기에 표시되지 않은 스킬이 ${n.toLocaleString("ko")}개 더 있습니다. 에이전트에게 해당 폴더를 요청하세요.`,
    secilenleriEkle: "선택한 항목 추가",
    eklenenler: (adlar) => `추가됨: ${adlar}. 앞으로 시작하는 대화에서 사용됩니다.`,
    eklenemedi: "추가되지 않은 항목이 있습니다",
    yapilamadi: "실행하지 못했습니다",
  },
};
