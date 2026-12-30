import type { TelefonIsiMetinleri } from "./tr";

export const zh: TelefonIsiMetinleri = {
  baslik: "手机",
  kart: {
    tap: (ajan: string, uygulama: string) => `${ajan} 想在你手机的 ${uygulama} 里点按`,
    write: (ajan: string, uygulama: string) => `${ajan} 想在你手机的 ${uygulama} 里输入文字`,
  },
  yazilacak: "将要输入的内容",
  ekrandakiAdi: "屏幕上的名称：",
  adYok: "屏幕没有给出这个位置的名称。",
  bilinmeyenUygulama: "某个应用",
  adimlar: {
    look: "看了屏幕",
    open: "打开了应用",
    tap: "点按了",
    write: "输入了文字",
    scroll: "滚动了",
    back: "返回了",
    home: "回到了主屏幕",
  },
};
