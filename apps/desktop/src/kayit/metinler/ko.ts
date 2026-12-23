import type { KayitMetinleri } from "./tr";

export const ko: KayitMetinleri = {
  soru: "이 대화를 vault에 저장할까요?",
  aciklama:
    "예를 선택하면 vault에 노트가 만들어지고 대화가 진행되는 대로 기록됩니다. 대화는 어느 쪽이든 왼쪽에 남습니다.",
  kapali: (klasor: string) =>
    `예를 선택하면 vault가 켜지고 대화가 그곳의 노트에 기록됩니다: ${klasor}. 대화는 어느 쪽이든 왼쪽에 남습니다.`,
  evet: "예, 저장",
  hayir: "아니요, 저장 안 함",
  once: "메시지를 보내기 전에 선택하세요.",
  isaret: "vault에 있음",
  isaretAciklama: "vault에서 이 대화의 노트 열기",
  ayar: "대화를 vault에 저장",
  ayarAciklama:
    "새 대화마다 물어보거나 여기서 미리 정할 수 있습니다. 대화는 어느 쪽이든 왼쪽에 남습니다.",
  sor: "묻기",
  hep: "항상 저장",
  hic: "저장하지 않음",
  klasor: "대화",
  sen: "나",
  dosyalar: "변경된 파일",
};
