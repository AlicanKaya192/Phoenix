import type { TerminalMetinleri } from "./tr";

export const ja: TerminalMetinleri = {
  terminal: "ターミナル",
  yeni: "新しいターミナル",
  sekmeyiKapat: (ad) => `ターミナル ${ad} を閉じる`,
  kapat: "ターミナルを閉じる",
  yukseklik: "ターミナルの高さ",
  gormez: "エージェントはこのターミナルを見ることも入力することもできません",
  uzaktanAcilmaz:
    "このウィンドウでのみ使えます。スマートフォンや別のコンピューターからは開けません。Phoenix のキーはターミナルに渡されません。",
  aciliyor: "ターミナルを開いています…",
  acilamadi: "ターミナルを開けませんでした。",
  secili: (satir) => `${satir} 行を選択中`,
  maskelenir: "秘密に見える値は伏せてから追加します。",
  sohbetYok: "追加するには、入力できるチャットを開いてください。",
  cokUzun: "選択が長すぎます。もっと短く選んでください。",
  dolu: "メッセージにこれ以上入りません。先に引用を 1 つ外してください。",
  vazgec: "キャンセル",
  mesajaEkle: "メッセージに追加",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "メッセージに追加しました。"
      : `メッセージに追加しました。秘密に見える値を ${gizlenen} 件伏せました。`,
  eklenemedi: "メッセージに追加できませんでした。",
  kapatilsinMi: "ターミナルを閉じますか？",
  calisiyor: "まだ動いているプログラムがあります：",
  durdur: "プログラムを止めて閉じる",
  gizle: "パネルを隠して動かし続ける",
  uygula: "適用",
};
