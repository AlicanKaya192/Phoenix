import type { KasaMetinleri } from "./tr";

export const ko: KasaMetinleri = {
  baslik: "자동 입력 보관함",
  aciklama:
    "허락하면 에이전트가 자신의 브라우저에서 로그인 양식을 채웁니다. 사용자 이름과 비밀번호는 에이전트에게 보이지 않습니다.",
  tarayiciKapali: "에이전트 브라우저가 꺼져 있습니다. 보관함은 켜져 있을 때만 작동합니다.",
  kayitlar: "로그인 정보",
  kayitYok: "아직 로그인 정보가 없습니다.",
  kapaliyken: "보관함이 꺼져 있으면 추가할 수 없습니다.",
  kayitEkle: "로그인 정보 추가",
  ad: "로그인 정보 이름",
  adNotu: "에이전트가 이 이름을 봅니다.",
  site: "사이트",
  kullanici: "사용자 이름",
  parola: "비밀번호",
  kullaniciAdi: "사용자 이름",
  parolasi: "비밀번호",
  kaydet: "저장",
  vazgec: "취소",
  kaldir: "제거",
  yerelNot:
    "이 컴퓨터에 있는 사이트는 에이전트가 직접 만들었을 수 있습니다. 다른 곳에서 쓰는 비밀번호는 쓰지 마세요.",
  sonDoldurmalar: "최근 입력",
  yersiz: "알 수 없는 주소",
  korumalar: "보호",
  okunamadi: "보관함을 읽지 못했습니다",
  degismedi: "보관함이 바뀌지 않았습니다",
  kaydiKaldir: (ad: string) => `${ad}: 제거`,
  silme: {
    baslik: "로그인 정보 제거",
    metin: (ad: string) =>
      `${ad}의 사용자 이름과 비밀번호가 이 컴퓨터에서 삭제됩니다. 되돌릴 수 없습니다.`,
  },
  sonuclar: {
    filled: "입력함, 직접 허락함",
    no_login: "입력하지 않음: 이 사이트의 로그인 정보가 없음",
    sent_elsewhere: "입력하지 않음: 양식이 다른 사이트로 전송됨",
  },
  koruma: [
    {
      ad: "값은 이 컴퓨터의 비밀번호 저장소에 있습니다",
      aciklama: "Phoenix의 파일이나 백업에는 기록되지 않습니다.",
    },
    {
      ad: "에이전트는 값을 보지 못합니다",
      aciklama: "페이지 글, 대화 기록, 화면 캡처에서 가려집니다.",
    },
    { ad: "매번 물어봅니다", aciklama: "허락은 그 한 번에만 유효합니다." },
    {
      ad: "다른 사이트에는 입력하지 않습니다",
      aciklama: "페이지나 양식이 전송되는 주소가 저장한 사이트가 아니면 입력하지 않습니다.",
    },
  ],
  uyari: {
    baslik: "자동 입력 보관함 켜기",
    risk: "에이전트는 값을 보지 못하지만 입력한 사이트는 값을 받습니다. 사이트 이름을 잘못 적으면 비밀번호가 그 사이트로 넘어갑니다.",
    ac: "켜기",
  },
  redler: {
    off: "먼저 보관함을 켜세요.",
    bad_name: "60자 이하의 이름을 붙이세요.",
    same_name: "이 사이트에 같은 이름의 로그인 정보가 있습니다.",
    bad_place: "사이트 이름을 적으세요. 예: example.com 또는 localhost:5173.",
    no_value: "사용자 이름이나 비밀번호를 적으세요.",
    bad_value: "값이 너무 길거나 양식에 넣을 수 없는 문자가 있습니다.",
    too_many: "보관함이 가득 찼습니다. 먼저 하나를 제거하세요.",
    vault_failed: "이 컴퓨터의 비밀번호 저장소가 응답하지 않았습니다. 다시 시도하세요.",
  },
  kart: {
    kayit: "로그인 정보",
    sayfa: "페이지",
    gonderim: "전송되는 곳",
    alanlar: "입력란",
    eslesiyor: "일치",
    sayfaninKendisi: "페이지가 직접 전송합니다",
    not: "에이전트는 값을 보지 못합니다. 양식은 채우기만 하고 보내지 않습니다.",
  },
};
