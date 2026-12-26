import type { KopruMetinleri } from "./tr";

export const ja: KopruMetinleri = {
  baslik: "Telegram から書く",
  ayar: "ボットに書かれた内容をエージェントに渡す",
  aciklama:
    "スマートフォンから自分のボットに書くと、このコンピューターのエージェントが答えます。Phoenix は開いたままにしてください。",
  once: "先にボットを追加してください。",
  bot: "あなたのボット",
  botNasil:
    "Telegram で @BotFather に /newbot と書き、受け取ったトークンをここに貼り付けてください。",
  botAciklama: "トークンはオペレーティングシステムのキーチェーンに保管されます。",
  belirtec: "ボットのトークン",
  kaydet: "保存",
  kaldir: "削除",
  baslangic: "新しいチャットを始めるエージェント",
  projesiz: "プロジェクトなし。チャット専用の一時フォルダーで作業します。",
  klasorSec: "フォルダーを選ぶ",
  projesizYap: "プロジェクトなしにする",
  ben: "自分",
  sen: "あなたのすべてのチャットを見られます。",
  baskasi: "自分で始めたチャットだけを見られます。",
  cikar: "外す",
  kendiniEkle: "自分を追加",
  kendiniEkleAciklama:
    "コードを受け取り、それをボットに書きます。コードのない人には何も返しません。",
  baskasiniEkle: "ほかの人を追加",
  baskasiUyari:
    "Claude と ChatGPT の契約は 1 人用です。ほかの人に使わせると規約に反する可能性があります。",
  ekle: "追加",
  adi: "名前",
  kodAl: "コードを取得",
  kod: (ad) => `コード: ${ad}`,
  kodNasil: (bot) =>
    `Telegram でボット @${bot} にこのコードを書いてください。1 回だけ、10 分間有効です。`,
  vazgec: "キャンセル",
  izinler: "自分の許可を Telegram から書いたときにも使う",
  izinlerAciklama:
    "オフの間は、コマンドごとにコンピューターで確認します。オンにすると、あなたのスマートフォンを手にした人が、許可済みのコマンドを確認なしで実行できます。追加したほかの人には決して適用されません。プロジェクトのないチャットでは、引き続きコマンドごとに確認します。",
  not: "許可はコンピューターでのみ行えます。Telegram からはできません。",
  aksaklik: {
    token_refused:
      "Telegram がトークンを受け付けなくなりました。ボットを削除して追加し直してください。",
    token_lost: "キーチェーンにトークンが見つかりません。ボットを削除して追加し直してください。",
    heard_elsewhere: "別のプログラムもこのボットを受信しています。どちらかを閉じてください。",
    unreachable: "Telegram に接続できません。再試行しています。",
  },
  uyari: {
    baslik: "Telegram から書くのをオンにする",
    ne: "追加した人は、Telegram からチャットを始めてエージェントに書けます。",
    risk: "あなたが書いた内容とエージェントの回答は Telegram のサーバーを通ります。あなたのスマートフォンを手にした人は誰でも、あなたの名前で書けます。",
    koruma: "保護",
    korumalar: [
      "コードで追加した人だけ。ほかの人には返事もしません",
      "許可はコンピューターでのみ行えます",
      "Phoenix が閉じている間に届いた古いメッセージは実行しません",
      "コンピューターに外からの入口は開きません",
    ],
    vazgec: "キャンセル",
    ac: "オンにする",
    kapat: "閉じる",
  },
  okunamadi: "Telegram の設定を読み取れませんでした",
  degismedi: "Telegram の設定は変わりませんでした",
  sorun: {
    locked_by_policy: "このコンピューターのポリシーファイルで許可されていません。",
    vault_failed: "オペレーティングシステムのキーチェーンが応答しませんでした。",
    not_a_token:
      "ボットのトークンではないようです。@BotFather から受け取ったものをそのまま貼り付けてください。",
    token_refused: "Telegram はこのトークンを認識しません。",
    unreachable:
      "Telegram に接続できませんでした。インターネットを確認してもう一度試してください。",
    no_token: "先にボットを追加してください。",
    name_needed: "名前を 40 文字以内で書いてください。",
    too_many_people: "追加できるのは 10 人までです。",
    folder_needed:
      "このエージェントはプロジェクトなしでは作業できません。フォルダーを選んでください。",
    no_such_folder: "このフォルダーは見つかりませんでした。",
  },
  politika: "ポリシーにより Telegram から書く機能はオフです。",
  denetimKisi: (sayi) => `${sayi} 人が書けます`,
};
