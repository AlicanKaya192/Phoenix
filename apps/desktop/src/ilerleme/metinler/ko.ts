import type { IlerlemeMetinleri } from "./tr";

export const ko: IlerlemeMetinleri = {
  ilerleme: "진행 상황",
  guncellendi: (saat) => `${saat} 업데이트됨`,
  yerinde: "이 카드는 제자리에서 업데이트되며 새 메시지를 추가하지 않습니다.",
  durum: {
    done: "완료",
    running: "진행 중",
    stopped: "중단됨",
    pending: "대기 중",
  },
  dahaFazla: (sayi) => `${sayi}단계 더`,
  ajanIcerigi: "에이전트 콘텐츠",
  agYok: "네트워크 없음",
  dosyaYok: "파일 없음",
  izinYok: "권한 없음",
  sayfa: (baslik) => `${baslik}: 에이전트가 보여 주는 페이지`,
  yalitilmis:
    "격리된 프레임입니다. 내용은 데이터일 뿐이며 앱에 메시지를 보내거나 창이나 링크를 열 수 없습니다.",
  engellendi: "프레임이 외부 링크를 열려고 했지만 열리지 않았습니다.",
};
