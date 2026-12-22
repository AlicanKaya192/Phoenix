import type { FarkMetinleri } from "./tr";

export const ja: FarkMetinleri = {
  degisiklikler: "変更",
  sohbeteDon: "チャットに戻る",
  farkiAc: "差分を開く",
  toplam: (dosya, satir) => `${dosya} ファイル · ${satir}`,
  tur: { added: "新規", modified: "変更", removed: "削除", renamed: "移動" },
  okunuyor: "変更を読み込んでいます…",
  depoYok: "このフォルダーは git リポジトリではないため、変更を表示できません。",
  okunamadi:
    "変更を読み込めませんでした。git がインストールされ、フォルダーが残っているか確認してください。",
  degisiklikYok: "最後のコミット以降、変更されたファイルはありません。",
  gizli: "このファイルには鍵やパスワードが含まれる可能性があるため、内容は表示しません。",
  ikili: "バイナリファイルのため、行はありません。",
  satirYok: "内容は変わっていません。",
  kisaltildi: "差分が長いため、一部を表示していません。",
  satiraYorum: (no, silinmis) =>
    silinmis ? `削除された ${no} 行目にコメント` : `${no} 行目にコメント`,
  satiraYaz: "この行にコメント",
  vazgec: "キャンセル",
  ekle: "コメントを追加",
  sen: "あなた",
  duzenle: "編集",
  sil: "削除",
  yorumSayisi: (sayi) => (sayi === 0 ? "コメントなし" : `コメント ${sayi} 件`),
  yalnizcaYorumlar:
    "エージェントに送られるのはあなたのコメントだけです。差分の内容はデータとして扱われます。",
  gonder: (ajan) => `コメントを ${ajan} に送信`,
  gonderilemedi: "コメントを送信できませんでした。ここに残っています。",
  mesajBasligi: "ユーザーのコメント（変更された行について）:",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya} の削除された ${no} 行目:` : `${dosya} の ${no} 行目:`,
};
