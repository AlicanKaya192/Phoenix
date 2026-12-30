import type { TelefonIsiMetinleri } from "./tr";

export const ja: TelefonIsiMetinleri = {
  baslik: "スマートフォン",
  kart: {
    tap: (ajan: string, uygulama: string) =>
      `${ajan}がスマートフォンの${uygulama}でタップしようとしています`,
    write: (ajan: string, uygulama: string) =>
      `${ajan}がスマートフォンの${uygulama}に入力しようとしています`,
  },
  yazilacak: "入力する内容",
  ekrandakiAdi: "画面での名前:",
  adYok: "画面にこの場所の名前がありません。",
  bilinmeyenUygulama: "アプリ",
  adimlar: {
    look: "画面を見ました",
    open: "アプリを開きました",
    tap: "タップしました",
    write: "入力しました",
    scroll: "スクロールしました",
    back: "戻りました",
    home: "ホーム画面に戻りました",
  },
};
