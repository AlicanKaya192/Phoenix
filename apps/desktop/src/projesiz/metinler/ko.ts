import type { ProjesizMetinleri } from "./tr";

export const ko: ProjesizMetinleri = {
  projesiz: "프로젝트 없음",
  projesizOturum: "프로젝트 없는 세션",
  geciciKlasor: "임시 폴더",
  aciklama: "프로젝트가 필요 없는 작업용입니다. 에이전트는 빈 임시 폴더에서 시작합니다.",
  basla: "프로젝트 없이 시작",
  yer: "세션 위치",
  yeniSohbet: "새 채팅",
  acilis: "무슨 이야기를 할까요?",
  acilisNotu:
    "에이전트는 이 채팅의 임시 폴더 안에서만 파일을 다룹니다. 명령은 폴더 밖에도 닿을 수 있어 매번 물어봅니다.",
  hazirlaniyor: "임시 폴더를 준비하는 중…",
  hazirlanamadi: "임시 폴더를 만들지 못했습니다.",
  yenidenDene: "다시 시도",
  sinir: "에이전트의 파일 도구는 이 임시 폴더 안에서만 읽고 씁니다.",
  kabuk: "셸 명령은 폴더 밖에도 닿을 수 있습니다. Phoenix가 막을 수 없어 명령마다 물어봅니다.",
  silinmez: "Phoenix는 이 폴더를 삭제하지 않습니다.",
  disariOkur: (ajan) =>
    `${ajan}: 파일 변경은 이 채팅의 임시 폴더 안에서만 합니다. 컴퓨터의 다른 파일은 묻지 않고 읽을 수 있습니다.`,
  ajanOlmaz: (ajan) =>
    `${ajan}는 프로젝트 없이 쓸 수 없습니다. 플러그인의 에이전트는 이 폴더 안에 머물게 할 수 없기 때문입니다.`,
  dosyaEkle: "파일 추가",
  kopyalandi: (adlar) => `세션 폴더로 복사했습니다: ${adlar}`,
  sirDosyasi: (ad) => `${ad}은(는) 복사하지 않았습니다. 키나 비밀번호를 담는 파일 이름입니다.`,
  kopyalanamadi: (ad) => `${ad}을(를) 복사하지 못했습니다.`,
  eklenemedi: "파일을 추가하지 못했습니다.",
  okumaEngellendi: "읽기 차단: 임시 폴더 밖입니다",
  yazmaEngellendi: "쓰기 차단: 임시 폴더 밖입니다",
  engelAciklama:
    "프로젝트 없는 세션은 임시 폴더 안의 파일만 쓸 수 있습니다. 파일을 세션에 추가하거나 프로젝트에서 새 세션을 여세요.",
  onerilenler: "추천 세션",
  yerelGecmis: "로컬 기록에서",
  neden: {
    message_waiting: "보낸 메시지가 에이전트에게 닿지 않았습니다",
    unfinished: "턴이 중간에 멈췄습니다",
    failed: "마지막 턴이 오류로 끝났습니다",
  },
  surdur: "이어서 하기",
  surdurAdi: (baslik) => `이어서 하기: ${baslik}`,
  yalnizYerel: "추천은 이 컴퓨터의 세션 기록에서만 나옵니다. 어디로도 보내지 않습니다.",
};
