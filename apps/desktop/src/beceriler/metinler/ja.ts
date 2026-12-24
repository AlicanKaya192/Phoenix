import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("ja");
const komut = (sayi: number) => `コマンド ${s(sayi)} 件`;
const beceri = (sayi: number) => `スキル ${s(sayi)} 件`;

export const ja: BeceriMetinleri = {
  kutuphane: "ライブラリ",
  komutlar: "コマンド",
  beceriler: "スキル",
  gosterilen: "表示する種類",
  komut: "コマンド",
  beceri: "スキル",
  kaynak: "提供元",
  kapsam: "範囲",
  kullanici: "ユーザー",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "コマンドとスキルを検索",
  araIpucu: "名前、説明、パス",

  tarama: "ライブラリの確認",
  saltOkur: "確認は読み取りだけで、ファイルは変更しません。",
  sonTarama: (zaman) => `前回の確認：${zaman}`,
  yenidenTara: "もう一度確認",
  bakiliyor: "フォルダーを確認しています…",
  projeler: "プロジェクトのフォルダーは、Phoenix にチャットがあるプロジェクトのものです。",
  yalnizcaYerel:
    "コマンドとスキルは、このコンピューターのファイルだけから読み込まれます。ダウンロードもマーケットもありません。",
  kisaltildi:
    "一覧は省略されています。フォルダーには Phoenix が確認する数より多くのファイルがあります。",
  bos: "コマンドもスキルも見つかりません",
  bosAciklama:
    "Claude Code、Codex、Gemini はそれぞれのフォルダーから読み込みます: .claude/commands、.claude/skills、.codex/skills、.gemini/config/skills、プロジェクトでは .agents/skills。そこにファイルを置くと、ここに表示されます。",
  komutYok: "コマンドはありません。",
  beceriYok: "スキルはありません。",
  sonucYok: (aranan) => `「${aranan}」に一致するものはありません。`,

  sorun: {
    link: "別の場所へのリンクです。Phoenix はリンクをたどりません。",
    too_large: "大きすぎてここでは開けません。",
    not_text: "テキストとして読めません。",
    unreadable: "読み取れません。このファイルの権限がない可能性があります。",
    gone: "もう元の場所にありません。もう一度確認してください。",
    read_only: "読み取り専用に設定されているため、変更できません。",
    unwritable: "書き込めなかったか、元の内容を保管できませんでした。ファイルは変わっていません。",
  },
  taranamadi: "フォルダーを読み取れませんでした",
  acilamadi: "ファイルを開けませんでした",
  farkAlinamadi: "差分を表示できませんでした",
  kaydedilemedi: "保存されませんでした",

  yerelDosya: "ローカルファイルのみ",
  metni: (ad) => `${ad} のテキスト`,
  farkiGor: "差分を見る",
  fark: "保存前の差分",
  farkEksik: (sayi) => `差分のうち ${s(sayi)} 行は表示されていません。`,
  sirVar: (satir) =>
    `${s(satir)} 行目に、キーやパスワードのような文字列があります。エージェントはこのファイルを読みます。必要がなければ、保存する前に取り除いてください。`,
  kaydet: "保存",
  iptal: "キャンセル",
  kaydedilmedi: "保存していない変更があります。",
  birak: "変更を破棄",
  duzenlemeyeDon: "編集に戻る",
  kaydedildi: "保存しました。元の内容はここにあります：",
  degisti: "その間にディスク上のファイルが変わりました",
  degistiNeden: "何も保存されていません。書いたテキストはここに残っています。",
  yeniHaliyleKarsilastir: "新しい内容と比べる",
};
