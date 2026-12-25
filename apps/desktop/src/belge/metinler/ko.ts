import type { BelgeMetinleri } from "./tr";

export const ko: BelgeMetinleri = {
  yorum: "댓글",
  yerTutucu: "여기서 무엇을 바꿀까요?",
  gonder: (ajan) => `${ajan}에게 보내기`,
  vazgec: "취소",
  gitmedi: "댓글을 보내지 못했습니다. 작성한 내용은 그대로 있습니다.",
  modelSonra: "에이전트가 작업 중입니다. 다른 모델은 다음 차례부터 적용됩니다.",
  ipucu: "한 부분을 클릭하고 바꿀 내용을 쓰면 그 부분만 바뀝니다.",
  duzenlemeIpucu: "한 부분을 클릭해 서식을 직접 바꾸거나 무엇을 바꿀지 적으세요.",
  kaydedilmedi:
    "변경 내용이 저장되지 않았습니다. 그사이 문서가 바뀌었습니다. 지금 내용은 아래와 같습니다.",
  bicim: "서식",
  bicimler: { kalin: "굵게", italik: "기울임", baslik: "제목", liste: "목록" },
  baglanti: "링크",
  adres: "링크 주소",
  baglantiYap: "링크 넣기",
  genislik: "패널 너비",
  genislikIpucu: "끌어서 너비를 바꾸고, 두 번 클릭하면 처음으로 돌아갑니다",
};
