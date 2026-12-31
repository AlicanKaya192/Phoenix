import type { TasimaMetinleri } from "./tr";

export const ko: TasimaMetinleri = {
  sen: "나",
  tamaminiGoster: "모두 보기",
  dahaAz: "간단히 보기",
  disaridaKalan: (sayi) => `가장 오래된 메시지 ${sayi}개는 보내지 않습니다`,
  gelen: (ad) => `${ad}에서 옮겨 온 대화`,
  araclar: (ad) => `${ad} · 도구`,
  eskisiDuruyor: "이전 대화는 그대로 남아 있습니다. 이것은 옮겨 온 사본입니다.",
};
