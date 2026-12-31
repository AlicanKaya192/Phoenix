import type { SesliMetinleri } from "./tr";

export const ko: SesliMetinleri = {
  dinliyor: "듣고 있어요",
  duydu: "들었어요",
  gitmedi: "질문하지 못했어요",
  konusuyor: "답을 말하고 있어요",
  sustur: "그만 말하기",
  kapat: "닫기",
  tasi: "끌어서 옮기기",
  yaziyor: "쓰는 중",
  secenekler: "선택지:",
  sormaz: {
    baslik: "이 대화에서는 묻지 않고 진행해요",
    alt: "음성으로 “모두 허용”이라고 말했어요. 되돌릴 수 없는 작업은 계속 물어봐요.",
    geri: "다시 묻기",
  },
  mikrofon: {
    kapat: "마이크 끄기",
    ac: "마이크 켜기",
    kapandi: "마이크 꺼짐",
    acildi: "마이크 켜짐",
  },
  anlik: {
    ses: (yuzde) => `볼륨 ${yuzde}%`,
    sessiz: "음소거됨",
    play: "음악 재생 중",
    pause: "음악을 멈췄습니다",
    next: "다음 곡",
    previous: "이전 곡",
    calanYok: "재생 중인 항목이 없습니다",
    parlaklik: (yuzde) => `밝기 ${yuzde}%`,
    pil: (yuzde, sarjda) => `배터리 ${yuzde}%${sarjda ? ", 전원 연결됨" : ""}`,
    goruntu: "스크린샷을 사진 폴더에 저장했습니다",
    tamam: "완료",
    aciliyor: (ad) => `${ad} 여는 중`,
  },
  ayar: {
    grup: "음성 대화",
    dinle: "“Phoenix”라고 하면 듣기",
    dinleAciklama:
      "마이크는 계속 켜져 있고 “Phoenix”라는 말만 기다립니다. 말한 내용은 이 컴퓨터에서 글로 바뀌며 저장되지 않습니다. 허락은 말로도 할 수 있습니다. 데이터를 지우는 일은 손으로만 확인합니다. 날씨를 물으면 도시 이름과 날짜만 open-meteo.com으로 보냅니다.",
    adaKapali: "아일랜드가 꺼져 있으면 작동하지 않습니다.",
    dinliyor: "듣고 있습니다. “Phoenix, what time is it?”처럼 말해 보세요.",
    hazirlaniyor: "준비 중…",
    dinlemeDosyasi: (boyut: string) =>
      `먼저 듣기 모델을 받아야 합니다: ${boyut}, 한 번만, huggingface.co에서.`,
    kart: "그래픽 카드로 듣기",
    kartDosyasi: (boyut: string) =>
      `그래픽 카드를 쓰면 더 빠르고 정확하게 듣습니다. 모델은 ${boyut}이며 huggingface.co에서 한 번만 받습니다.`,
    sesDosyasi: (boyut: string) =>
      `먼저 음성 모델을 받아야 합니다: ${boyut}, 한 번만, huggingface.co에서. 그때까지 답은 화면에 표시됩니다.`,
    indir: "받기",
    durdur: "중지",
    iniyor: (yuzde: number) => `받는 중: ${yuzde}%`,
    indirilemedi: {
      unreachable: "받지 못했습니다. 인터넷 연결을 확인하세요. 멈춘 곳부터 이어집니다.",
      wrong: "받은 파일이 예상한 파일이 아니어서 삭제했습니다. 다시 시도하세요.",
      not_kept: "파일을 저장하지 못했습니다. 디스크 공간을 확인하세요.",
    },
    sagir: {
      no_microphone: "마이크를 찾을 수 없습니다. 연결하면 저절로 듣기 시작합니다.",
      not_allowed:
        "Windows가 마이크를 허용하지 않습니다: 설정, 개인 정보 및 보안, 마이크에서 켜세요.",
      no_model: "듣기 모델을 읽을 수 없습니다.",
      unsupported: "이 컴퓨터에서는 아직 작동하지 않습니다.",
      gone: "듣기가 멈췄습니다. 껐다가 다시 켜세요.",
    },
    dil: "말하는 언어",
    dilAciklama:
      "언어 파일은 공통이라 더 받을 것이 없습니다. 튀르키예어와 영어 외에는 알림이나 날씨 같은 일을 Phoenix가 아니라 에이전트가 하므로 조금 더 걸립니다.",
    cinceSes: "중국어 목소리",
    cinceDosyasi: (boyut: string) =>
      `중국어 답을 들으려면 별도의 음성 파일을 받아야 합니다: ${boyut}, 한 번만, huggingface.co에서. 그때까지 답은 화면에 표시됩니다. 이 언어는 여성 목소리만 있습니다.`,
    cevap: "답변",
    cevapAciklama:
      "음성으로 물으면 답이 이렇게 옵니다. 이렇게 시작한 대화는 묻지 않고 vault에 저장됩니다. “저장하지 않음”을 골랐다면 저장하지 않습니다.",
    sormadan: "말한 일은 묻지 않고 하기",
    sormadanAciklama:
      "프로그램 열기, 그리기, 파일 쓰기, 웹 검색은 허락을 기다리지 않습니다. 삭제, 전송, 내려받기, 설치는 계속 묻습니다.",
    mikrofon: "마이크",
    mikrofonAciklama:
      "꺼져 있으면 Phoenix가 전혀 듣지 않으며, 나머지는 그대로 작동합니다. 아일랜드의 마이크 버튼도 똑같이 작동합니다.",
    mikrofonSimdiKapali: "마이크가 꺼져 있습니다. Phoenix가 듣지 않습니다.",
    mikrofonTusu: "마이크 단축키",
    mikrofonTusuAciklama: "어떤 프로그램에서든 마이크를 끄고 켭니다.",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Shift + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "음성", yazi: "화면 글자" },
    ses: "Phoenix의 목소리",
    sesAciklama: "목소리는 이 컴퓨터에서 AI가 만듭니다.",
    sesler: { F1: "여성", M4: "남성" },
    dene: "들어 보기",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "글자의 위치",
    yerAciklama: "화면 가운데에서 시작합니다. 원하는 곳으로 끌어다 놓으면 그 자리에 남습니다.",
    ortala: "가운데로 옮기기",
  },
};
