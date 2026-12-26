import type { WebSayfasiMetinleri } from "./tr";

export const ko: WebSayfasiMetinleri = {
  baslik: "브라우저에서 Phoenix 열기",
  ayar: "브라우저 탭 허용",
  aciklama: "이 컴퓨터의 브라우저 탭에서 Phoenix를 사용합니다. Phoenix 자체는 열려 있어야 합니다.",
  adres: "새 탭",
  adresAciklama: (adres) => `${adres}에서 열립니다. 이 버튼으로만 들어갈 수 있습니다.`,
  portYok: "빈 포트를 찾지 못했습니다. 껐다가 다시 켜세요.",
  ac: "브라우저에서 열기",
  karar: "탭에서 권한을 주고 설정을 바꿀 수 있게 하기",
  kararAciklama:
    "꺼져 있으면 권한 카드와 설정은 Phoenix 창에서만 처리합니다. 켜면 탭 앞에 앉은 누구나 내 이름으로 권한을 줄 수 있습니다.",
  sekmeler: (sayi) => `허용된 탭 ${sayi}개`,
  sekmelerAciklama: "내보낸 탭은 대화를 닫습니다. 다시 들어오려면 새로 열어야 합니다.",
  cikar: "모두 내보내기",
  uyari: {
    baslik: "브라우저 탭 허용",
    ne: "연 탭은 대화를 읽고, 메시지를 쓰고, 새 대화를 시작합니다.",
    risk: "탭을 열어 두는 동안 컴퓨터 앞에 앉은 누구나 대화를 볼 수 있습니다.",
    koruma: "보호",
    korumalar: [
      "127.0.0.1 전용이며 네트워크의 다른 기기는 연결할 수 없습니다",
      "탭은 1분 동안 한 번만 쓸 수 있는 주소로 들어옵니다",
      "다른 웹 페이지와 프로그램은 들어올 수 없습니다",
      "따로 열지 않는 한 권한과 설정은 Phoenix 창에 남습니다",
    ],
    vazgec: "취소",
    ac: "켜기",
    kapat: "닫기",
  },
  okunamadi: "브라우저 설정을 읽을 수 없습니다",
  degismedi: "브라우저 설정이 바뀌지 않았습니다",
  acilamadi: "탭을 열 수 없습니다",
  sorun: {
    locked_by_policy: "이 컴퓨터의 정책 파일에서 허용하지 않습니다.",
    not_open: "페이지가 지금 닫혀 있습니다. 껐다가 다시 켜세요.",
    no_files: "페이지 파일을 찾지 못했습니다. Phoenix를 다시 시작하세요.",
  },
  politika: "정책이 브라우저 탭을 끕니다.",
  denetimKarar: "탭에서 권한을 줄 수 있음",
  sekme: {
    penceredeCevapla: "Phoenix 창에서 답하세요",
    pencerede: "이 작업은 Phoenix 창에서 합니다.",
    yetki: (yol) =>
      `이 탭은 대화를 읽고 씁니다. 권한과 설정도 여기서 쓰려면 Phoenix 창의 ${yol}에서 허용하세요.`,
    kabuk: "컴퓨터에서 창을 여는 작업은 브라우저에서 되지 않습니다.",
    kapat: "닫기",
    disarida: "이 탭은 허용되지 않았습니다",
    disaridaAciklama: (yol) =>
      `Phoenix 창에서 ${yol}으로 가서 “브라우저에서 열기”를 누르세요. 주소는 한 번만 쓸 수 있으며, 탭을 새로 고쳐도 끊기지 않습니다.`,
    kopuk: "Phoenix에 연결할 수 없습니다",
    kopukAciklama:
      "Phoenix가 닫혔거나 브라우저 접근이 꺼졌을 수 있습니다. Phoenix를 열고 거기서 이 탭을 다시 여세요.",
  },
};
