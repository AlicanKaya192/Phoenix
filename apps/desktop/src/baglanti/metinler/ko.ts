import type { BaglantiMetinleri } from "./tr";

export const ko: BaglantiMetinleri = {
  ilkBaslik: "시작하려면 에이전트를 연결하세요",
  baslik: "에이전트를 연결하세요",
  kopukBaslik: "지금 연결된 에이전트가 없습니다",
  kopukAciklama: "세션은 그대로 있습니다. 에이전트를 연결하면 멈춘 곳부터 이어서 할 수 있습니다.",
  hazir: "준비됨",
  girisGerekli: "로그인 필요",
  kuruluDegil: "설치되지 않음",
  desteklenmiyor: "지원하지 않는 버전",
  denenmemis: "시험하지 않은 버전",
  pathteYok: "PATH에 없음",
  girisYapildi: "로그인됨",
  hazirMetni: "연결되었습니다. 사용량은 첫 답변과 함께 사이드바에 표시됩니다.",
  girisMetni: (urun) =>
    `로그인은 ${urun} 자체 화면에서 합니다. 끝나면 카드가 저절로 새로 고쳐집니다.`,
  yokMetni:
    "이 컴퓨터에서 찾을 수 없습니다. Phoenix는 직접 설치하지 않고 브라우저에서 설치 페이지를 엽니다.",
  eskiMetni: (kurulu, enAz) =>
    `설치된 버전은 ${kurulu}, 필요한 버전은 ${enAz} 이상입니다. CLI를 업데이트하기 전에는 세션이 시작되지 않습니다.`,
  yeniMetni: (denenen) =>
    `시험한 최신 버전은 ${denenen}입니다. 연결은 되지만 알 수 없는 권한 요청이 오면 세션이 중지됩니다.`,
  basla: (ad) => `${ad}(으)로 시작`,
  nasilGuncellerim: "업데이트 방법",
  uyariylaBaglan: "경고를 확인하고 연결",
  yerTutucu: "메시지를 쓰려면 먼저 에이전트를 연결하세요",
  ipucu: (proje) => `${proje} · 권한: 매번 묻기`,
  ajanBagliDegil: "연결된 에이전트 없음",
  hazirYok: "준비됨 0",
  bagliAjanYok: "연결된 에이전트 없음",
};
