import type { NoktaMetinleri } from "./tr";

export const ko: NoktaMetinleri = {
  noktalar: "체크포인트",
  sayi: (sayi) => `${sayi}개`,
  kapat: "체크포인트 닫기",
  neden: {
    prompt: "메시지 후",
    tool: "도구 사용 후",
    before_restore: "되돌리기 전",
    before_removal: "제거 전",
    other: "수동",
  },
  phoenix: "Phoenix",
  dosya: (sayi) => (sayi === 0 ? "변경 없음" : `파일 ${sayi}개`),
  buNoktayaDon: "이 시점으로 돌아가기",
  onizleniyor: "무엇이 바뀔지 확인하는 중…",
  aynisi: "폴더가 이미 이 시점과 같습니다.",
  yeniNokta: "현재 상태를 먼저 새 체크포인트로 저장합니다. 기록은 삭제되지 않습니다.",
  gizliler: ".env와 키 파일은 체크포인트에 들어가지 않습니다.",
  vazgec: "취소",
  geriYukle: "복원",
  yukleniyor: "복원하는 중…",
  yuklendi: "복원했습니다. 이전 상태는 목록 맨 위 체크포인트에 있습니다.",
  dokunulmadi: (sayi) =>
    `파일 ${sayi}개는 건드리지 않았습니다. 어느 체크포인트에도 없는 것이 그 자리에 있습니다.`,
  mesgul: "이 폴더에서 에이전트가 작업 중입니다. 턴이 끝나거나 중지한 뒤 다시 시도하세요.",
  olmadi: "복원하지 못했습니다.",
  okunuyor: "체크포인트를 읽는 중…",
  okunamadi: "체크포인트를 읽지 못했습니다.",
  bos: "아직 체크포인트가 없습니다. git 저장소에서는 메시지마다, 그리고 파일을 바꾸는 도구를 쓸 때마다 만들어집니다.",
};
