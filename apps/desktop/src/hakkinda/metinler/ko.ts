import type { HakkindaMetinleri } from "./tr";

export const ko: HakkindaMetinleri = {
  ne: "내 계정으로 Claude, Codex, Gemini를 한 창에서 실행합니다.",
  kopyala: "버전 정보 복사",
  kopyalandi: "복사했습니다",
  kopyalanamadi: "복사하지 못했습니다",
  giden: "인터넷으로 나가는 것",
  gidenler: {
    phoenix: {
      ad: "Phoenix 자체",
      aciklama:
        "사용 데이터도 오류 보고서도 보내지 않습니다. 데이터를 모으는 Phoenix 서버는 없습니다.",
    },
    surum: {
      ad: "업데이트 확인",
      aciklama:
        "새 버전이 있는지 github.com에 물어보며, 사용자에 관한 정보는 보내지 않습니다. 이 페이지에서 끌 수 있습니다.",
    },
    ajan: {
      ad: "에이전트에게 쓴 내용",
      aciklama:
        "메시지, 첨부한 파일, 에이전트가 읽은 내용은 선택한 에이전트의 서비스로 갑니다. Claude는 Anthropic, Codex는 OpenAI, Gemini는 Google입니다. 이 컴퓨터의 모델을 쓰면 모두 밖으로 나가지 않습니다.",
    },
    ses: {
      ad: "목소리",
      aciklama:
        "이 컴퓨터에서 글로 바뀌며 녹음은 남지 않습니다. 글은 에이전트에게 입력한 메시지처럼 전송됩니다.",
    },
    hava: {
      ad: "날씨",
      aciklama: "말로 물으면 도시의 이름과 위치, 날짜가 open-meteo.com으로 갑니다.",
    },
    model: {
      ad: "음성 모델",
      aciklama: "내려받을 때 huggingface.co에서 가져옵니다. 그 뒤에는 인터넷 없이 작동합니다.",
    },
    beceri: {
      ad: "스킬 검색",
      aciklama: "GitHub에서 스킬을 찾으면 입력한 말이 github.com으로 갑니다.",
    },
    telegram: {
      ad: "Telegram",
      aciklama: "연결하면 봇과 나눈 대화가 Telegram을 거칩니다. 처음에는 꺼져 있습니다.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "켜면 프로필에 Phoenix를 쓰고 있다는 것과 일하는 에이전트 수가 보입니다. 프로젝트 이름과 메시지는 보내지 않습니다.",
    },
    telefon: {
      ad: "휴대폰",
      aciklama: "같은 네트워크에서 이 컴퓨터에 직접 연결되며 중간에 서버가 없습니다.",
    },
  },
  parcalar: "음성과 날씨",
  parcalarNot:
    "음성 모델은 큰 설치 파일에 들어 있습니다. 작은 설치 파일에서는 원할 때 내려받습니다.",
  whisper: "말한 내용을 글로 바꿉니다.",
  supertonic: "Phoenix의 목소리. AI가 만들며 실제 사람의 목소리인 것처럼 내세울 수 없습니다.",
  ema: "튀르키예어 여성 목소리. AI가 설계했으며 실제 사람의 목소리가 아닙니다.",
  hava_verisi: "날씨 데이터.",
  sayfasi: (ad) => `${ad} 페이지 열기`,
  lisanslar: "라이선스",
  kaynakAciklama: "Phoenix의 GitHub 페이지를 엽니다.",
  paketAciklama: (sayi) => `들어 있는 패키지 ${sayi}개와 다른 프로젝트에서 가져온 코드.`,
  paketler: (sayi) => `패키지 (${sayi})`,
  alinan: "가져온 코드",
  ara: "패키지나 라이선스 검색",
  paketYok: "이 이름의 패키지가 없습니다.",
  kapat: "닫기",
};
