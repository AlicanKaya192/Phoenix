import type { IlerlemeMetinleri } from "./tr";

export const ja: IlerlemeMetinleri = {
  ilerleme: "進行状況",
  guncellendi: (saat) => `${saat} に更新`,
  yerinde: "このカードはその場で更新され、新しいメッセージは追加しません。",
  durum: {
    done: "完了",
    running: "進行中",
    stopped: "途中で終了",
    pending: "待機中",
  },
  dahaFazla: (sayi) => `ほかに ${sayi} ステップ`,
  ajanIcerigi: "エージェントの内容",
  agYok: "ネットワークなし",
  dosyaYok: "ファイルなし",
  izinYok: "権限なし",
  sayfa: (baslik) => `${baslik}: エージェントが表示したページ`,
  yalitilmis:
    "隔離されたフレームです。中身はデータで、アプリにメッセージを送ることも、ウィンドウやリンクを開くこともできません。",
  engellendi: "フレームが外部リンクを開こうとしましたが、開きませんでした。",
};
