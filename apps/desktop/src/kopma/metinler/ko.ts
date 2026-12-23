import type { KopmaMetinleri } from "./tr";

export const ko: KopmaMetinleri = {
  kapandi: (ad: string) => `${ad} 프로세스가 예기치 않게 종료되었습니다`,
  yenidenBaglandi: (sayi: number) => `다시 연결됨 · 기록 온전함, 이벤트 ${sayi}개`,
  yaridaKaldi: "중단됨",
  baslik: (sayi: number) =>
    sayi === 1 ? "도구 호출 하나가 중단되었습니다" : `도구 호출 ${sayi}개가 중단되었습니다`,
  seninKararin: (ad: string) => `${ad} · 직접 결정하세요`,
  aciklama: () =>
    "프로세스가 종료될 때 실행 중이던 호출이라 어디까지 진행되었는지 알 수 없습니다. Phoenix는 중단된 호출을 스스로 다시 실행하지 않습니다.",
  yenidenCalistir: "다시 실행",
  baskaSoyle: "아니요, 실행하지 마세요. 할 일을 직접 쓰겠습니다",
  yinelendi: "다시 실행하도록 요청함",
  yinelenmedi: "다시 실행하지 않음",
  surdurulemedi: (ad: string) => `${ad} 세션을 중단된 곳부터 이어갈 수 없습니다`,
  surdurulemediAciklama:
    "이번 차례에 Phoenix가 다시 연결하지 못했습니다. 대화 기록은 그대로이며 삭제된 것은 없습니다. 새 메시지를 쓰면 한 번 더 시도합니다.",
  yeniOturum: "새 세션 시작",
};
