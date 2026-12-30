import type { TelefonIsiMetinleri } from "./tr";

export const ko: TelefonIsiMetinleri = {
  baslik: "휴대폰",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan}이(가) 휴대폰의 ${uygulama}에서 누르려고 합니다`,
    write: (ajan: string, uygulama: string) =>
      `${ajan}이(가) 휴대폰의 ${uygulama}에 입력하려고 합니다`,
  },
  yazilacak: "입력할 내용",
  ekrandakiAdi: "화면에 표시된 이름:",
  adYok: "화면에 이 위치의 이름이 없습니다.",
  bilinmeyenUygulama: "앱",
  adimlar: {
    look: "화면을 봤습니다",
    open: "앱을 열었습니다",
    tap: "눌렀습니다",
    write: "입력했습니다",
    scroll: "스크롤했습니다",
    back: "뒤로 갔습니다",
    home: "홈 화면으로 갔습니다",
  },
};
