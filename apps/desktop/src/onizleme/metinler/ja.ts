import type { OnizlemeMetinleri } from "./tr";

export const ja: OnizlemeMetinleri = {
  onizleme: "プレビュー",
  adres: "アドレス",
  yenile: "再読み込み",
  kapat: "プレビューを閉じる",
  yerel: "ローカル",
  dis: "外部",
  kip: "プレビューのモード",
  gezin: "閲覧",
  tasarim: "デザイン",
  bosBaslik: "サーバーのアドレスを入力",
  bosAciklama:
    "確認なしで開くのは、このコンピューター上のページだけです。ページ自身が外部から読み込むもの（フォント、画像）は確認しません。",
  sec: "ページの要素をクリックしてください。",
  secilen: "選んだ要素",
  disMetin: "外部のテキスト · エージェントにはデータとして渡す",
  istek: "何を変えますか？",
  nasilGider: "書いた内容はメッセージとして、要素のテキストはデータとして送られます。",
  sohbetYok: "送るにはチャットを開いてください。",
  ayri: "プレビューは別に動き、Phoenix のファイルや権限には触れられません。",
  disBaslik: "外部のアドレスを開きますか？",
  disAciklama: "プレビューがこのコンピューターの外のアドレスへ移動しようとしています:",
  disUyari:
    "サイトはあなたの訪問とこのコンピューターの IP アドレスを知ります。許可はこのサイトとこのプレビューだけに有効です。",
  vazgec: "キャンセル",
  ac: "開く",
  politikaKapali: "このコンピューターのポリシーファイルが外部のアドレスを禁止しています。",
  acilmaz:
    "このアドレスはプレビューでは開けません。開けるのは http と https のページだけで、Phoenix 自身のアドレスは開けません。",
  acilamadi: "プレビューを開けませんでした。",
  gonderilemedi: "メッセージを送信できませんでした。書いた内容は残っています。",
  anlat: (ajan) => (ajan === null ? "エージェントに伝える" : `${ajan} に伝える`),
};
