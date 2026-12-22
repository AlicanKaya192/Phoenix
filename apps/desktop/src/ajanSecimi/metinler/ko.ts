import type { SecimMetinleri } from "./tr";

export const ko: SecimMetinleri = {
  menu: "에이전트와 모델",
  hazir: "준비됨",
  denenmemis: "준비됨 · 검증되지 않은 버전",
  giris: "로그인 필요",
  kuruluDegil: "설치되지 않음",
  surumEski: "지원되지 않는 버전",
  model: (n) => `모델 ${n}개`,
  varsayilan: "기본값",
  varsayilanModel: "기본 모델",
  kendisiSecer: (cli) => `${cli}에서 자동 선택`,
  cipVarsayilan: (ajan) => `${ajan} · 기본 모델`,
  yenile: "목록 새로 고침",
  yukleniyor: (cli) => `${cli}에서 모델 목록을 가져오는 중`,
  listeYok: "목록 없음",
  alinamadi: "모델 목록을 가져오지 못했습니다",
  alinamadiAciklama: (cli) => `${cli}에서 목록을 주지 않았습니다. 기본 모델로 시작할 수 있습니다.`,
  gez: "이동",
  sutun: "에이전트 / 모델",
  sec: "선택",
  kapat: "닫기",
};
