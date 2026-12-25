import type { KolMetinleri } from "./tr";

export const ko: KolMetinleri = {
  ac: "스레드 열기",
  kapat: "스레드 닫기",
  durdur: "스레드 중지",
  gorev: "채팅에서 맡긴 작업",
  cevapGeldi: (b) => `“${b}” 스레드가 답했습니다`,
  surenler: (n) => `스레드 ${n}개 작업 중`,
  hepsi: "이 채팅의 스레드",
  panel: (b) => `스레드: ${b}`,
  yaz: "이 스레드에 쓰기",
  gonder: "보내기",
  gitmedi: "메시지가 스레드에 전달되지 않았습니다. 다시 시도하세요.",
  arac: { basladi: "스레드를 시작함", bakti: "스레드를 확인함" },
  haller: {
    calisiyor: "작업 중",
    onay: "허가 대기",
    sira: "순서 대기",
    askida: "일시 중단",
    bitti: "완료",
    hata: "오류",
    durduruldu: "중지됨",
  },
};
