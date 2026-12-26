import type { EklentiMetinleri } from "./tr";

export const ko: EklentiMetinleri = {
  baslik: "설치된 플러그인",
  ozet: (sayi, acik) => `플러그인 ${sayi}개 · 켜짐 ${acik}개`,
  denetim: (sayi) => (sayi === 0 ? "켜진 플러그인 없음" : `켜진 플러그인: ${sayi}개`),
  okunuyor: "플러그인을 읽는 중…",
  okunamadi: "플러그인을 읽지 못했습니다.",
  yenidenDene: "다시 시도",
  olmadi: "Phoenix가 처리하지 못했습니다. 다시 시도하세요.",
  mcpyeGit: "MCP 서버와 계정",
  klasordenKur: "폴더에서 설치",
  bos: "설치된 플러그인 없음",
  bosAciklama:
    "플러그인은 내 컴퓨터의 폴더에서 설치하는 작은 프로그램입니다. 작업이 끝나면 무언가를 하거나 에이전트에게 도구를 줍니다.",
  not: "플러그인은 별도의 프로그램이며 코드가 Phoenix 안에서 실행되지 않습니다. 에이전트가 플러그인의 도구를 호출하면 평소처럼 물어봅니다.",
  kaynak:
    "플러그인은 이 컴퓨터의 폴더에서만 설치됩니다. Phoenix는 플러그인을 내려받지 않습니다. 처음에는 꺼져 있습니다.",
  dosya: "정의 파일",
  ad: "이름",
  surum: "버전",
  yayimci: "만든 사람",
  dosyaSayisi: "파일",
  dinler: "리스너",
  arac: "도구",
  yazan: (kim) => `만든 사람: ${kim}`,
  secenekler: (ad) => `${ad}: 옵션`,
  izinleriDegistir: "권한 변경",
  degerleriGir: "값 입력",
  kaldir: "제거",
  ajan: {
    ad: "플러그인 에이전트",
    urun: "플러그인의 에이전트",
    baslik: "에이전트",
    sormayabilir: "묻지 않고 할 수 있음",
    aciklama:
      "가져오는 에이전트는 다른 사람의 프로그램입니다. 묻지 않고 파일을 바꾸고 명령을 실행할 수 있습니다. Phoenix는 에이전트가 묻는 것만 묻고, 한 일은 채팅에 보여 줍니다.",
    kapali:
      "이 채팅의 에이전트를 가져온 플러그인이 꺼져 있거나 제거되었습니다. 플러그인을 켜면 채팅이 이어집니다.",
  },
  istekler: "요청하는 것",
  istek: {
    olay: (olaylar) => `알림 받기: ${olaylar}`,
    okur: "채팅 내용 읽기",
    yazar: "채팅에 메시지 쓰기",
    arac: "에이전트에게 도구 주기",
    ajan: "자체 에이전트 가져오기",
    site: (site) => `인터넷: ${site}`,
    deger: (ad) => `값: ${ad}`,
  },
  olaylar: {
    session_started: "채팅 시작",
    turn_started: "에이전트 작업 시작",
    waiting_for_you: "답변 대기",
    turn_finished: "작업 완료",
    turn_failed: "작업 중단",
    session_ended: "채팅 종료",
  },
  izinYok: "허용 안 함",
  zorlanamaz: "강제할 수 없음",
  zorlanamazAciklama:
    "“강제할 수 없음”이라고 적힌 줄은 플러그인 스스로의 말일 뿐입니다. 프로그램이 인터넷 어디로 나가는지 Phoenix가 통제할 수 없습니다.",
  durum: {
    off: "꺼짐",
    ready: "켜짐",
    running: "실행 중",
    ended: "종료됨",
    not_started: "시작 안 됨",
    wrote_too_often: "중지됨",
    changed: "파일 변경됨",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null
        ? "프로그램이 스스로 종료되었습니다."
        : `프로그램이 스스로 종료되었습니다(코드 ${kod}).`,
    not_started:
      "프로그램을 시작하지 못했습니다. 필요한 프로그램이 이 컴퓨터에 설치되어 있지 않을 수 있습니다.",
    wrote_too_often: "한 시간에 60개가 넘는 메시지를 써서 중지되었습니다.",
    changed: (dosya) =>
      `“${dosya}” 파일이 설치 후 변경되었습니다. 신뢰한다면 폴더에서 다시 설치하세요.`,
  },
  yenidenBaslat: "다시 시작",
  kur: {
    baslik: "폴더에서 플러그인 설치",
    klasor: "폴더",
    sec: "폴더 선택",
    baska: "다른 폴더",
    okunuyor: "폴더를 읽는 중…",
    yerine: (eski) => `${eski} 버전을 대체합니다. 권한을 다시 물어봅니다.`,
    kapaliGelir: "처음에는 꺼져 있습니다. 켤 때 무엇을 할 수 있는지 직접 고릅니다.",
    kur: "설치",
  },
  ac: {
    baslik: (ad) => `${ad} 켜기`,
    risk: "이 프로그램은 내 컴퓨터에서 내 권한으로 실행됩니다. 파일을 읽고 인터넷에 접속할 수 있습니다. 만든 사람을 신뢰하지 않으면 켜지 마세요.",
    izinler: "할 수 있는 일",
    okur: "채팅 내용 읽기",
    okurAciklama: "모든 채팅에서 내 메시지와 에이전트의 답변을 봅니다.",
    yazar: "채팅에 메시지 쓰기",
    yazarAciklama:
      "플러그인이 쓴 메시지는 에이전트를 작동시키며 플러그인 이름으로 시작합니다. 에이전트는 내 권한 설정으로 작동합니다.",
    ac: "켜기",
    kaydet: "저장",
  },
  deger: {
    baslik: (ad) => `${ad}: 값`,
    aciklama: "시스템 키체인에 보관되며 이 플러그인에만 전달됩니다.",
    kayitli: "저장됨",
    yok: "입력 안 됨",
    kaydet: "저장",
  },
  kaldirma: {
    baslik: (ad) => `${ad}을(를) 제거할까요?`,
    ne: "Phoenix에 있는 사본, 권한, 저장된 값이 삭제됩니다. 설치할 때 쓴 폴더는 건드리지 않습니다.",
    kaldir: "제거",
  },
  ret: {
    unknown: "이 플러그인은 더 이상 목록에 없습니다.",
    folder_unreadable: "폴더를 읽지 못했습니다.",
    no_plugin_file: "이 폴더에 phoenix-eklenti.json 파일이 없습니다. Phoenix 플러그인이 아닙니다.",
    made_for_newer: "이 플러그인은 더 새로운 Phoenix용으로 만들어졌습니다.",
    id_invalid:
      "플러그인 ID가 맞지 않습니다. 영문자, 숫자, -, _를 쓸 수 있고 “phoenix”로 시작할 수 없습니다.",
    name_taken: "같은 이름의 MCP 서버가 있습니다. 먼저 그 이름을 바꾸세요.",
    asks_nothing: "이 플러그인은 아무것도 하지 않습니다. 리스너도 도구도 에이전트도 없습니다.",
    too_large: "폴더가 너무 큽니다. 최대 500MB, 파일 20,000개까지 설치할 수 있습니다.",
    secret_in_text:
      "정의 파일에 비밀번호나 키가 그대로 적혀 있습니다. 만든 사람이 “secrets” 목록으로 옮겨야 합니다.",
    not_what_was_seen: "확인한 뒤 폴더가 변경되었습니다. 다시 확인하세요.",
    vault_failed: "시스템 키체인이 값을 받지 않았습니다.",
    copy_failed: "파일을 복사하지 못했습니다. 디스크 공간이 있는지 확인하세요.",
  },
  retAyrinti: {
    file_not_understood: (neden) => `정의 파일을 이해하지 못했습니다: ${neden}`,
    command_invalid: (komut) => `실행할 프로그램을 찾지 못했습니다: ${komut}`,
    value_name_invalid: (ad) => `값이 맞지 않습니다: ${ad}`,
    link_inside: (dosya) =>
      `폴더 안에 다른 곳으로 이어지는 링크가 있습니다: ${dosya}. 이런 폴더는 설치되지 않습니다.`,
    changed: (dosya) => `“${dosya}” 파일이 설치 후 변경되었습니다. 폴더에서 다시 설치하세요.`,
    value_missing: (ad) => `먼저 ${ad} 값을 입력하세요.`,
  },
};
