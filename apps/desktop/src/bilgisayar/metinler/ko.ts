import type { BilgisayarMetinleri } from "./tr";

export const ko: BilgisayarMetinleri = {
  baslik: "컴퓨터 사용",
  ayar: "에이전트가 다른 프로그램에서 작업하도록 허용",
  aciklama:
    "Claude, Codex, Gemini가 허용한 프로그램의 창을 보고 클릭하고 입력합니다. 열려 있는 대화에는 다음 메시지부터, Codex에는 새 대화에만 적용됩니다.",
  kipler: { off: "끔", ask_every_action: "모든 동작마다 묻기", ask_risky_only: "위험할 때만 묻기" },
  sinirlar: [
    "어떤 프로그램에 들어갈지는 대화마다 따로 묻습니다.",
    "Phoenix, 터미널, 시스템 설정, 비밀번호 관리자는 아래에서 허용하기 전까지 열 수 없습니다.",
    "에이전트는 아래에서 허용하기 전까지 비밀번호 칸에 입력할 수 없습니다. 그 내용도 보지 못합니다. 그림에서는 가려집니다. Phoenix는 프로그램이 알려 주는 정보로 칸을 알아봅니다.",
    "보내기, 삭제, 구매로 보이는 버튼은 먼저 묻습니다. Phoenix는 프로그램이 알려준 이름으로 버튼을 구분하므로 이름이 잘못되면 알아채지 못합니다.",
    "창의 화면은 에이전트의 모델로 전송되며, 에이전트 프로그램이 자체 기록에 보관할 수 있습니다.",
    "어떤 프로그램에 있든 Ctrl+Alt+Esc를 누르면 모두 즉시 닫힙니다.",
  ],
  acik: (ajan) => `${ajan}이(가) 다른 프로그램에서 작업할 수 있음`,
  gosterir: (ajan) => `${ajan}: 화면에서 가리킬 수 있지만 조작은 못 함`,
  kapat: "중지",
  kart: {
    guide: (ajan, uygulama) => `${ajan}이(가) ${uygulama}에서 길을 안내하려고 합니다`,
    open: (ajan, uygulama) => `${ajan}이(가) ${uygulama} 사용을 원합니다`,
    click: (ajan, uygulama) => `${ajan}이(가) ${uygulama}에서 클릭하려고 합니다`,
    drag: (ajan, uygulama) => `${ajan}이(가) ${uygulama}에서 끌거나 그리려고 합니다`,
    type: (ajan, uygulama) => `${ajan}이(가) ${uygulama}에 입력하려고 합니다`,
    press: (ajan, uygulama) => `${ajan}이(가) ${uygulama}에서 키를 누르려고 합니다`,
  },
  riskli: "위험할 수 있음",
  rehberNotu:
    "허용하면 이 대화가 그 창을 보고 화면에 표시를 띄웁니다. 클릭하거나 입력할 수는 없습니다.",
  acmaNotu:
    "허용하면 이 대화가 해당 프로그램 창과 그 안에 보이는 모든 것을 봅니다. 언제든 중지할 수 있습니다.",
  yazilacak: "입력할 내용",
  programinAdi: "프로그램이 알려준 이름:",
  adYok: "프로그램이 이 위치의 이름을 알려주지 않습니다.",
  adimlar: {
    guide: "안내를 요청함",
    point: "가리킴",
    apps: "프로그램을 확인함",
    open: "프로그램을 요청함",
    look: "창을 확인함",
    click: "클릭함",
    drag: "끌었음",
    type: "입력함",
    press: "키를 누름",
    scroll: "스크롤함",
  },
};
