import type { YerelApiMetinleri } from "./tr";

export const ko: YerelApiMetinleri = {
  baslik: "로컬 API",
  ayar: "이 컴퓨터의 스크립트가 Phoenix에 물어볼 수 있게 허용",
  aciklama:
    "직접 만든 스크립트가 대화를 읽거나 일어나는 일을 듣습니다. 스크립트는 대화를 시작하거나 메시지를 쓰거나 허가할 수 없습니다.",
  adres: "주소",
  adresAciklama: "이 컴퓨터에서만 연결할 수 있습니다.",
  portYok: "빈 포트가 없습니다. 껐다가 다시 켜세요.",
  anahtarlar: {
    read: { ad: "읽기 키", aciklama: "대화 목록, 상태, 작성된 내용을 읽습니다." },
    notify: {
      ad: "알림 키",
      aciklama: "무언가 일어났다는 것만 압니다. 작성된 내용은 보지 못합니다.",
    },
  },
  yok: "만들지 않음",
  olustur: "만들기",
  yenile: "새로 만들기",
  yenileIpucu: "새 키를 만듭니다. 이전 키는 바로 쓸 수 없게 됩니다.",
  kaldir: "제거",
  kopyala: "복사",
  kopyalandi: "복사됨",
  kasa: "키는 운영체제의 키체인에 보관됩니다.",
  nasil: (baslik) => `스크립트는 ${baslik} 헤더로 키를 보냅니다. 물어볼 수 있는 것:`,
  sorular: {
    status: "일하는 에이전트 수와 나를 기다리는 수",
    sessions: "대화와 그 상태",
    messages: "대화에 작성된 내용",
    events: "일어나는 일을 실시간으로 듣기(알림 키 사용)",
  },
  sohbetYeri: "대화",
  uyari: {
    baslik: "로컬 API 켜기",
    ne: "키를 아는 모든 프로그램은 이 컴퓨터에서 실행되는 동안 Phoenix에 물어볼 수 있습니다.",
    risk: "읽기 키를 얻은 프로그램은 모든 대화를 읽을 수 있습니다. 직접 만든 스크립트에만 주세요.",
    koruma: "보호",
    korumalar: [
      "127.0.0.1만 허용. 네트워크의 다른 기기는 연결할 수 없습니다",
      "웹 페이지는 키를 알아도 거부됩니다",
      "읽기와 알림은 별도의 키. 만들기 전에는 둘 다 없습니다",
      "어떤 키로도 작업을 시작하거나 허가할 수 없습니다",
    ],
    vazgec: "취소",
    ac: "켜기",
    kapat: "닫기",
  },
  okunamadi: "로컬 API를 읽을 수 없습니다",
  degismedi: "로컬 API가 변경되지 않았습니다",
  sorun: {
    locked_by_policy: "이 컴퓨터의 정책 파일이 허용하지 않습니다.",
    vault_failed: "운영체제의 키체인이 응답하지 않았습니다.",
    key_missing: "이 키는 더 이상 없습니다. 다시 만드세요.",
  },
  politika: "정책이 로컬 API를 끕니다.",
  denetimOkur: "읽기 키가 있음",
};
