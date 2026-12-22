import type { NoktaMetinleri } from "./tr";

export const ja: NoktaMetinleri = {
  noktalar: "チェックポイント",
  sayi: (sayi) => `${sayi} 件`,
  kapat: "チェックポイントを閉じる",
  neden: {
    prompt: "メッセージの後",
    tool: "ツールの後",
    before_restore: "戻る前",
    before_removal: "削除の前",
    other: "手動",
  },
  phoenix: "Phoenix",
  dosya: (sayi) => (sayi === 0 ? "変更なし" : `${sayi} ファイル`),
  buNoktayaDon: "この時点に戻る",
  onizleniyor: "変更される内容を確認しています…",
  aynisi: "フォルダーはすでにこの時点と同じです。",
  yeniNokta: "現在の状態を先に新しいチェックポイントとして保存します。記録は削除されません。",
  gizliler: ".env と鍵ファイルはチェックポイントに入りません。",
  vazgec: "キャンセル",
  geriYukle: "復元",
  yukleniyor: "復元しています…",
  yuklendi: "復元しました。直前の状態は一覧の先頭にあります。",
  dokunulmadi: (sayi) =>
    `${sayi} 個のファイルには触れていません。どのチェックポイントにもないものがその場所にあります。`,
  mesgul:
    "このフォルダーでエージェントが作業中です。ターンの終了後、または停止してからもう一度お試しください。",
  olmadi: "復元できませんでした。",
  okunuyor: "チェックポイントを読み込んでいます…",
  okunamadi: "チェックポイントを読み込めませんでした。",
  bos: "チェックポイントはまだありません。git リポジトリでは、メッセージごと、およびファイルを変更するツールごとに作成されます。",
};
