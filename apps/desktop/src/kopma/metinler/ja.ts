import type { KopmaMetinleri } from "./tr";

export const ja: KopmaMetinleri = {
  kapandi: (ad: string) => `${ad} のプロセスが予期せず終了しました`,
  yenidenBaglandi: (sayi: number) => `再接続しました · 記録は完全です（${sayi} 件のイベント）`,
  yaridaKaldi: "中断",
  baslik: (sayi: number) =>
    sayi === 1 ? "ツール呼び出しが中断されました" : `${sayi} 件のツール呼び出しが中断されました`,
  seninKararin: (ad: string) => `${ad} · あなたが決めます`,
  aciklama: () =>
    "プロセスの終了時に実行中だったため、どこまで進んだかは不明です。Phoenix が中断された呼び出しを自動で再実行することはありません。",
  yenidenCalistir: "もう一度実行",
  baskaSoyle: "いいえ、実行しない。指示は自分で書きます",
  yinelendi: "再実行を依頼しました",
  yinelenmedi: "再実行していません",
  surdurulemedi: (ad: string) => `${ad} のセッションを中断した所から続けられません`,
  surdurulemediAciklama:
    "このターンでは Phoenix は再接続できませんでした。チャットの記録は残っており、何も削除されていません。新しいメッセージを書くと、もう一度試します。",
  yeniOturum: "新しいセッションを始める",
};
