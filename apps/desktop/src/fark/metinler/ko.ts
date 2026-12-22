import type { FarkMetinleri } from "./tr";

export const ko: FarkMetinleri = {
  degisiklikler: "변경 사항",
  sohbeteDon: "채팅으로 돌아가기",
  farkiAc: "차이 열기",
  toplam: (dosya, satir) => `파일 ${dosya}개 · ${satir}`,
  tur: { added: "새 파일", modified: "변경됨", removed: "삭제됨", renamed: "이동됨" },
  okunuyor: "변경 사항을 읽는 중…",
  depoYok: "이 폴더는 git 저장소가 아니어서 변경 사항을 보여 줄 수 없습니다.",
  okunamadi: "변경 사항을 읽지 못했습니다. git이 설치되어 있고 폴더가 그대로 있나요?",
  degisiklikYok: "마지막 커밋 이후 변경된 파일이 없습니다.",
  gizli: "이 파일에는 키나 비밀번호가 있을 수 있어 내용을 표시하지 않습니다.",
  ikili: "바이너리 파일이라 줄이 없습니다.",
  satirYok: "내용은 바뀌지 않았습니다.",
  kisaltildi: "차이가 너무 길어 일부를 표시하지 않습니다.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `삭제된 ${no}번째 줄에 댓글 쓰기` : `${no}번째 줄에 댓글 쓰기`,
  satiraYaz: "이 줄에 댓글 쓰기",
  vazgec: "취소",
  ekle: "댓글 추가",
  sen: "나",
  duzenle: "수정",
  sil: "삭제",
  yorumSayisi: (sayi) => (sayi === 0 ? "댓글 없음" : `댓글 ${sayi}개`),
  yalnizcaYorumlar: "에이전트에게는 내 댓글만 전달됩니다. 차이 내용은 데이터로만 남습니다.",
  gonder: (ajan) => `${ajan}에게 댓글 보내기`,
  gonderilemedi: "댓글을 보내지 못했습니다. 여기에 그대로 있습니다.",
  mesajBasligi: "사용자 댓글 (변경된 줄에 대해):",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, 삭제된 ${no}번째 줄:` : `${dosya}, ${no}번째 줄:`,
};
