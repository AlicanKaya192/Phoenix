import type { RehberMetinleri } from "./tr";

export const ko: RehberMetinleri = {
  baslik: "Phoenix 알아보기",
  bolumler: "항목",
  kapat: "소개 닫기",
  geri: "이전",
  ileri: "다음",
  basla: "시작하기",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "내 에이전트",
    baslik: "내 계정으로 작동합니다",
    metin:
      "Phoenix는 이 컴퓨터의 Claude, Codex, Gemini를 한 창에 모읍니다. 내 구독으로 로그인하며, Phoenix는 비밀번호를 볼 수 없습니다. 하나만 연결해도 시작할 수 있습니다. Claude Code, Codex, Antigravity, ChatGPT의 이전 대화를 메뉴에서 가져와 여기서 이어 갈 수 있습니다.",
    dugme: "계정 열기",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} / ${kod}`,
    baslik: (sohbet, kod) => `질문은 ${sohbet}, 프로젝트는 ${kod}`,
    metin: (sohbet, kod) =>
      `왼쪽 위의 두 아이콘으로 전환합니다. ${sohbet}에서는 질문하고 글과 파일을 만들게 합니다. ${kod}에서는 폴더를 고르면 에이전트가 그 안의 파일로 작업합니다. Blender, Unity, Unreal Engine이 컴퓨터에 있으면 에이전트가 그 프로그램에서도 작업할 수 있습니다.`,
    sohbetOrnekleri: ["이 글을 쉽게 고쳐 줘", "월 예산표를 만들어 줘"],
    kodOrnekleri: ["테스트가 실패하는 이유를 찾아 고쳐 줘", "로그인 페이지를 다시 만들어 줘"],
  },
  izin: {
    ad: "권한",
    baslik: "중요한 일을 하기 전에 먼저 묻습니다",
    metin:
      "에이전트가 명령을 실행하려 하면 이런 카드가 나옵니다. 한 번만 허용하거나, 같은 일은 다시 묻지 않게 하거나, 거절할 수 있습니다. 데이터를 지우는 명령은 매번 묻습니다.",
    dugme: "물어볼 항목 고르기",
  },
  ada: {
    ad: "아일랜드",
    baslik: "Phoenix가 뒤에 있어도 진행 상황이 보입니다",
    metin:
      "아일랜드는 화면 위쪽 가장자리에 있는 작은 창입니다. 에이전트가 일하는 동안 지금 단계를 보여 줍니다. 포인터를 올리면 단계 목록이 열리고, 권한이 필요하면 거기서 바로 답합니다.",
    dugme: "아일랜드 설정",
    is: "과제 준비하기",
    adimlar: ["과제 읽기", "자료 모으기", "답 쓰기", "파일 저장하기"],
  },
  sesli: {
    ad: "음성",
    baslik: "먼저 “Phoenix”, 그다음에 원하는 것",
    metin:
      "마이크는 이름만 기다리므로 부탁할 때마다 “Phoenix”로 시작하세요. 아일랜드가 열리면 들은 것입니다. 그 아래에 지금 이야기하는 모델이 표시됩니다. 일하는 중에도 같은 방법으로 끼어들 수 있습니다. 음성 파일은 설정에서 한 번만 받습니다. 튀르키예어와 영어는 준비되어 있고 나머지 여덟 언어는 설정에서 고릅니다. 중국어 목소리는 따로 받습니다. 목소리는 이 컴퓨터에서 글로 바뀌고 저장되지 않습니다.",
    tusAciklama:
      "어떤 프로그램에서든 마이크를 켜고 끕니다. 지금 고르거나 나중에 설정에서 고르세요.",
    dugme: "음성 켜기",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "프로그램을 열고 사용합니다" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "짧게 알려 줍니다" },
      { soz: "Phoenix, switch to Opus", ne: "모델을 바꿉니다" },
      { soz: "Phoenix, have Claude write a game", ne: "일을 다른 에이전트에게 맡깁니다" },
      { soz: "Phoenix, step back", ne: "화면에서 물러납니다" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "메모와 대화를 내 폴더에",
    metin:
      "Vault는 컴퓨터에 있는 보통 폴더이고 설정에서 켭니다. Obsidian을 쓰고 있다면 내 vault를 연결하거나 메모를 복사해 올 수 있습니다. 새 대화를 시작하면 거기에 저장할지 묻습니다. 에이전트는 허용한 경우에만 메모를 읽습니다.",
    dugme: "Vault 설정",
    klasorler: ["대화", "결정", "아이디어", "프로젝트"],
    not: "주말 계획",
    satirlar: ["토요일 아침에 출발.", "호텔 후보 두 곳:"],
    bag: "호텔 비교",
  },
  harita: {
    ad: "Vault 지도",
    baslik: "모든 메모가 뇌 주위에",
    metin:
      "Vault를 열면 이 지도가 먼저 나옵니다. 최근에 바뀐 메모는 뇌 가까이에, 오래된 메모는 바깥에 있고 조각 하나가 폴더 하나입니다. 이름을 클릭하면 그 메모가 열립니다. 그룹과 평면 보기로도 바꿀 수 있습니다.",
  },
  telefon: {
    ad: "휴대폰",
    baslik: "자리를 떠나면 휴대폰으로 이어 가세요",
    metin:
      "안드로이드 휴대폰에 Phoenix 앱을 설치하고 이 컴퓨터와 연결하세요. 대화를 읽고, 에이전트에게 쓰고, 요청에 답할 수 있습니다. 컴퓨터가 켜져 있고 휴대폰과 같은 네트워크에 있어야 합니다.",
    dugme: "휴대폰 추가",
    sohbetler: ["월 예산표", "로그인 페이지", "주말 계획"],
  },
  kisayollar: {
    ad: "단축키",
    baslik: "가장 자주 쓰게 될 키",
    metin: "모두 설정에서 바꿀 수 있습니다. 이 소개는 왼쪽 위 메뉴에 있으니 언제든 다시 여세요.",
    dugme: "모든 단축키",
    yeni: "새 대화",
    ara: "대화 검색",
    palet: "명령을 이름으로 찾기",
    ayarlar: "설정",
  },
};
