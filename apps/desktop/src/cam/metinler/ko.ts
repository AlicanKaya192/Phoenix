import type { CamMetinleri } from "./tr";

export const ko: CamMetinleri = {
  grup: "배경과 유리 효과",
  anahtar: "배경 그림과 유리 효과",
  anahtarAciklama:
    "창 뒤에 그림을 놓고 채팅과 사이드바를 반투명 유리로 바꿉니다. 기본값은 꺼짐입니다.",
  saydamlikAzaltilmis:
    "시스템에서 투명도를 줄이도록 설정되어 있어 지금은 유리 효과가 적용되지 않습니다.",
  onizleme: "미리보기",
  ornek: {
    oturumlar: "세션",
    seciliOturum: "수업에서 뒤로 버튼",
    ikinciOturum: "실시간 스키마: SQL 수업",
    ucuncuOturum: "CHANGELOG 2.1.1 초안",
    anaMetin: "기본 글자는 유리 위에서 이렇게 보입니다",
    ikincilMetin: "보조 글자: 시간, 힌트, 상태 줄",
    opak: "코드, 변경 내용, 승인 상자는 불투명하게 유지됩니다",
    yaz: "Phoenix에게 메시지 쓰기",
  },
  okunurluk: "가독성",
  okunurlukNotu: "선택한 그림에서 가장 읽기 어려운 지점 기준",
  anaMetin: "기본 글자",
  ikincilMetin: "보조 글자",
  esik: (oran: string) => `${oran} 이상이어야 합니다(WCAG AA). 최소 덮개는 이 기준으로 계산합니다.`,
  gorsel: "그림",
  gorselNotu: "내 컴퓨터에서 가져오며 인터넷으로 보내지 않습니다",
  manzaralar: { "kor-vadisi": "잉걸불 계곡", "ogle-yaylasi": "한낮의 초원" },
  dosyadanSec: "파일에서 선택",
  bulunamadi: (dosya: string) => `${dosya}을(를) 찾을 수 없음`,
  acilamadi: (dosya: string) => `${dosya}을(를) 열 수 없음`,
  ortuCekildi: {
    karsit: "이 그림에는 아주 밝은 곳과 아주 어두운 곳이 있습니다.",
    diger: "이 그림에는 더 두꺼운 덮개가 필요합니다.",
    sonuc: (taban: string) =>
      `덮개가 ${taban}보다 낮으면 보조 글자를 읽을 수 없습니다. 최소 덮개를 올리고 덮개를 그 값에 맞췄습니다.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "선택한 파일이 제자리에 없습니다.", aciklama: "" },
    unreadable: {
      baslik: "그림을 열 수 없습니다.",
      aciklama: "파일이 손상되었거나 읽을 수 없습니다.",
    },
    too_large: {
      baslik: "그림이 너무 큽니다.",
      aciklama: "최대 20MB, 6400만 화소까지 쓸 수 있습니다.",
    },
    unsupported: {
      baslik: "이 파일은 사용할 수 없습니다.",
      aciklama: "PNG, JPEG, WebP 그림만 열 수 있습니다.",
    },
    failed: {
      baslik: "그림을 가져오지 못했습니다.",
      aciklama: "Phoenix가 파일에 접근할 수 없었습니다.",
    },
  },
  hazirDonuldu: "기본 제공 그림으로 돌아갔습니다.",
  yenidenSec: "다시 선택",
  ortu: "덮개",
  ortuNotu: "값이 낮을수록 그림이 더 잘 보입니다",
  taban: (yuzde: string) => `최소 ${yuzde}`,
  bulaniklik: "흐림",
  camNerede: "유리 효과 위치",
  yer: { hepsi: "채팅과 사이드바", kenar: "사이드바만" },
  dip: "코드, 변경 내용, 승인 상자, 입력란은 항상 불투명합니다. 최소 덮개는 선택한 그림의 가장 밝은 곳과 가장 어두운 곳을 기준으로 계산하며 그보다 낮출 수 없습니다.",
};
