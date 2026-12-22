import type { SesMetinleri } from "./tr";

export const ko: SesMetinleri = {
  grup: "알림 소리",
  durum: { acik: "켜짐", kapali: "꺼짐" },
  aciklama: "소리가 꺼져 있으면 어떤 일에도 소리가 나지 않습니다.",
  secenekler: "소리 설정",
  olaylar: {
    onay: "허락 대기 중",
    bitti: "완료",
    hata: "오류",
    mesaj: "에이전트 간 메시지",
  },
  sesler: {
    "kisa-can": "짧은 종소리",
    yumusak: "부드러운 소리",
    "iki-vurus": "두 번 두드림",
    yok: "없음",
  },
  dinle: (olay) => `듣기: ${olay}`,
  ozelZil: "내 소리",
  ozelZilAciklama:
    "이 컴퓨터에서 고른 소리 파일만 쓸 수 있습니다. 주소와 다운로드는 쓸 수 없습니다.",
  dosyaSec: "파일 선택",
  duzey: "음량",
  sorunlar: {
    missing: "고른 파일이 제자리에 없습니다.",
    unreadable: "파일이 손상되었거나 읽을 수 없습니다.",
    too_large: "파일이 너무 큽니다. 최대 2MB입니다.",
    unsupported: "WAV와 MP3 파일만 재생합니다.",
    failed: "Phoenix가 파일에 접근하지 못했습니다.",
  },
  hazirDonuldu: "대신 기본 소리를 냅니다.",
};
