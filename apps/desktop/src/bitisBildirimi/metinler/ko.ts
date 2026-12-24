import type { BitisMetinleri } from "./tr";

export const ko: BitisMetinleri = {
  baslik: "완료 알림",
  ayar: "실행이 끝나면 주소로 알리기",
  aciklama:
    "실행이 끝날 때마다 지정한 주소로 작은 메시지를 보냅니다. 휴대폰 알림이나 홈 자동화 같은 자신의 서비스에 쓸 수 있습니다.",
  adresYok: "먼저 주소를 저장하세요.",
  adres: "주소",
  adresAciklama: "메시지를 보낼 주소. https만 가능합니다.",
  yer: "https://example.com/phoenix",
  kaydet: "저장",
  degistir: "변경",
  vazgec: "취소",
  kaldir: "제거",
  gonderilen: "보내는 내용",
  not: "작성된 내용은 보내지 않습니다. 리디렉션을 따라가지 않으며 내부 네트워크 주소는 거부합니다. 주소는 운영체제의 키체인에 보관되며 다시 표시되지 않습니다.",
  dene: "테스트 보내기",
  degismedi: "완료 알림이 변경되지 않았습니다",
  okunamadi: "완료 알림을 읽을 수 없습니다",
  politika: "정책이 완료 알림을 끕니다.",
  sonuclar: {
    delivered: "전달됨",
    redirected: "서버가 다른 주소로 리디렉션했지만 따라가지 않았습니다",
    not_found: "주소를 찾을 수 없습니다",
    inner_network: "주소가 내부 네트워크로 이어져 보내지 않았습니다",
    unreachable: "응답이 없습니다",
    address_lost: "키체인에서 주소를 읽을 수 없습니다. 다시 저장하세요",
  },
  kabulEdilmedi: (kod) => `서버가 받지 않았습니다(HTTP ${kod})`,
  son: (sonuc, zaman) => `마지막 메시지: ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "이 컴퓨터의 정책 파일이 허용하지 않습니다.",
    vault_failed: "운영체제의 키체인이 응답하지 않았습니다.",
    no_address: "먼저 주소를 저장하세요.",
    not_https: "주소는 https://로 시작해야 합니다.",
    not_understood: "웹 주소가 아니거나 허용되지 않는 문자가 있습니다.",
    inner_network:
      "이 주소는 내부 네트워크나 이 컴퓨터의 것입니다. 인터넷 주소만 사용할 수 있습니다.",
  },
};
