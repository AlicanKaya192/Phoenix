import type { AktarmaMetinleri } from "./tr";

export const ko: AktarmaMetinleri = {
  baslik: "다른 앱에서 대화 가져오기",
  nereden: "가져올 곳",
  dosyadan: "ChatGPT와 claude.ai",
  ara: "제목이나 프로젝트로 검색",
  sohbet: (n) => `대화 ${n}개`,
  mesaj: (n) => `메시지 ${n}개`,
  adsiz: "제목 없는 대화",
  projesiz: "프로젝트 없음",
  projeninHepsi: (ad) => `${ad}: 모든 대화`,
  hepsi: "모두",
  burada: "Phoenix에 있음",
  okunuyor: "대화를 읽는 중…",
  yok: (ad) => `이 컴퓨터에 가져올 ${ad} 대화가 없습니다.`,
  dosyaAnlat:
    "이 대화는 컴퓨터가 아니라 계정에 있습니다. 데이터를 내보낸 다음(ChatGPT: 설정, 데이터 제어 / claude.ai: 설정, 개인정보) 이메일로 받은 ZIP 파일의 압축을 풀고 그 폴더를 고르세요.",
  klasorSec: "폴더 고르기",
  baskaKlasor: "다른 폴더 고르기",
  dosyaSorunu: {
    no_chats: "이 폴더에서 대화를 찾지 못했습니다. conversations.json 파일이 있어야 합니다.",
    too_large: "파일이 너무 커서 읽을 수 없습니다.",
    unreadable: "폴더를 읽지 못했습니다.",
  },
  nasilSurer: {
    claude: "대화는 복사되고 원본은 그대로 남습니다. 글을 쓰면 Claude가 멈춘 곳부터 이어 갑니다.",
    codex: "대화는 복사되고 원본은 그대로 남습니다. 글을 쓰면 Codex가 멈춘 곳부터 이어 갑니다.",
    gemini:
      "대화는 복사되고 원본은 그대로 남습니다. 글을 쓰면 대화 내용이 Gemini에게 전달되어 거기서부터 이어집니다.",
    dosya:
      "ChatGPT 대화는 Codex로, claude.ai 대화는 Claude로 이어집니다. 글을 쓰면 대화 내용이 에이전트에게 전달됩니다.",
  },
  secili: (n) => `${n}개 선택됨`,
  vazgec: "취소",
  aktar: "가져오기",
  aktariliyor: "가져오는 중…",
  eksik: (n) => `대화 ${n}개는 읽지 못했습니다. 나머지는 가져왔습니다.`,
  olmadi: "가져오지 못했습니다. 다시 시도하세요.",
  aktarildi: (ad) => `${ad}에서 가져온 채팅입니다`,
  asliDuruyor: "원본은 그대로 남아 있습니다.",
  kapat: "닫기",
};
