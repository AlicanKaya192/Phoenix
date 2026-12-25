import type { AdaSorMetinleri } from "./tr";

export const ko: AdaSorMetinleri = {
  yerTutucu: "Phoenix에게 묻기",
  devam: "이어서 묻기",
  gonder: "묻기",
  kapat: "닫기(Esc)",
  yeni: "새 질문",
  secim: (secili) => `AI와 모델: ${secili}`,
  yer: (secili) => `작업 위치: ${secili}`,
  yerler: "작업 위치",
  projesiz: "프로젝트 없음",
  projeGerek: (ajan) =>
    `${ajan}: 프로젝트 없이는 작동할 수 없습니다. 한 폴더 안에 머물게 할 방법이 없기 때문입니다. Phoenix에서 프로젝트를 열거나 다른 AI를 고르세요.`,
  kaydedilir: "vault에 기록함",
  kaydedilmez: "vault에 기록 안 함",
  baslamadi: "채팅을 시작할 수 없습니다. Phoenix에서 AI가 준비되었는지 확인하세요.",
  gitmedi: "메시지를 보내지 못했습니다. 다시 시도하거나 채팅에서 여세요.",
  bilgisayarAcik: "컴퓨터 사용 가능",
  bilgisayarKapali: "컴퓨터 사용 불가",
  bilgisayarOlmadi: "변경하지 못했습니다. 이유는 Phoenix 설정의 보안에서 볼 수 있습니다.",
  ayar: {
    ad: "아일랜드에서 묻기",
    aciklama:
      "어떤 프로그램에서든 이 키를 짧게 누르면 글로, 누르고 있으면 말로 물을 수 있습니다. 손을 떼면 보내지고 답은 아일랜드에 표시됩니다. 마이크는 누르고 있는 동안에만 켜집니다. 채팅은 Phoenix에 남고 화면은 전송되지 않습니다.",
    baskasinda: "다른 프로그램이 이 키를 쓰고 있습니다. 다른 키를 고르세요.",
    yok: "이 시스템에서는 아직 작동하지 않습니다.",
    adaKapali: "아일랜드가 꺼져 있으면 작동하지 않습니다.",
    tuslar: {
      kapali: "끔",
      ctrl_shift: "Ctrl + Shift + 스페이스",
      alt: "Alt + 스페이스",
      ctrl_alt: "Ctrl + Alt + 스페이스",
    },
  },
};
