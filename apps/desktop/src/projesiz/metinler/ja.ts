import type { ProjesizMetinleri } from "./tr";

export const ja: ProjesizMetinleri = {
  projesiz: "プロジェクトなし",
  projesizOturum: "プロジェクトなしのセッション",
  geciciKlasor: "一時フォルダー",
  aciklama: "プロジェクトが要らない作業向けです。エージェントは空の一時フォルダーから始めます。",
  basla: "プロジェクトなしで開始",
  yer: "セッションの場所",
  yeniSohbet: "新しいチャット",
  acilis: "何を話しましょうか?",
  acilisNotu:
    "エージェントが触れるのは、このチャットの一時フォルダー内のファイルだけです。コマンドは外にも届くため、毎回確認します。",
  hazirlaniyor: "一時フォルダーを準備中…",
  hazirlanamadi: "一時フォルダーを作成できませんでした。",
  yenidenDene: "再試行",
  sinir: "エージェントのファイルツールは、この一時フォルダーの中だけで読み書きします。",
  kabuk:
    "シェルコマンドはフォルダーの外にも届きます。Phoenix では防げないため、コマンドごとに確認します。",
  silinmez: "Phoenix はこのフォルダーを削除しません。",
  disariOkur: (ajan) =>
    `${ajan} がファイルを変更するのは、このチャットの一時フォルダー内だけです。パソコン内のほかのファイルは確認なしで読み取れます。`,
  ajanOlmaz: (ajan) =>
    `${ajan} はプロジェクトなしでは使えません。プラグインのエージェントはこのフォルダー内にとどめられないためです。`,
  dosyaEkle: "ファイルを追加",
  kopyalandi: (adlar) => `セッションのフォルダーにコピーしました: ${adlar}`,
  sirDosyasi: (ad) => `${ad} はコピーしていません。鍵やパスワードを含むファイルの名前です。`,
  kopyalanamadi: (ad) => `${ad} をコピーできませんでした。`,
  eklenemedi: "ファイルを追加できませんでした。",
  okumaEngellendi: "読み取りをブロック: 一時フォルダーの外です",
  yazmaEngellendi: "書き込みをブロック: 一時フォルダーの外です",
  engelAciklama:
    "プロジェクトなしのセッションが使えるのは、一時フォルダーの中のファイルだけです。ファイルをセッションに追加するか、プロジェクトで新しいセッションを開いてください。",
  onerilenler: "おすすめのセッション",
  yerelGecmis: "ローカル履歴から",
  neden: {
    message_waiting: "メッセージがエージェントに届いていません",
    unfinished: "ターンが途中で止まりました",
    failed: "最後のターンがエラーで終わりました",
  },
  surdur: "再開",
  surdurAdi: (baslik) => `再開: ${baslik}`,
  yalnizYerel:
    "おすすめは、このコンピューターのセッション履歴だけから選ばれます。どこにも送信されません。",
};
