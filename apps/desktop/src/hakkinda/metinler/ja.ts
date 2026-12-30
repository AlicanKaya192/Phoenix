import type { HakkindaMetinleri } from "./tr";

export const ja: HakkindaMetinleri = {
  ne: "自分のアカウントで Claude、Codex、Gemini を一つのウィンドウで動かします。",
  kopyala: "バージョン情報をコピー",
  kopyalandi: "コピーしました",
  kopyalanamadi: "コピーできませんでした",
  giden: "インターネットに送られるもの",
  gidenler: {
    phoenix: {
      ad: "Phoenix 自体",
      aciklama:
        "利用データもクラッシュレポートも送りません。あなたのデータを集める Phoenix のサーバーはありません。",
    },
    surum: {
      ad: "アップデートの確認",
      aciklama:
        "新しいバージョンがあるかを github.com に確認します。あなたに関する情報は送りません。このページでオフにできます。",
    },
    ajan: {
      ad: "エージェントに書いたこと",
      aciklama:
        "メッセージ、添付したファイル、エージェントが読んだものは、選んだエージェントのサービスに送られます。Claude は Anthropic、Codex は OpenAI、Gemini は Google です。このコンピューターのモデルを使う場合、これらは外に出ません。",
    },
    ses: {
      ad: "あなたの声",
      aciklama:
        "このコンピューターで文字になり、録音は残りません。文字は、エージェントに入力したメッセージと同じように送られます。",
    },
    hava: {
      ad: "天気",
      aciklama: "声で尋ねると、都市の名前と位置、日付が open-meteo.com に送られます。",
    },
    model: {
      ad: "音声モデル",
      aciklama:
        "ダウンロードすると huggingface.co から取得します。その後はインターネットなしで動きます。",
    },
    beceri: {
      ad: "スキルの検索",
      aciklama: "GitHub でスキルを探すと、入力した言葉が github.com に送られます。",
    },
    telegram: {
      ad: "Telegram",
      aciklama: "接続すると、ボットとのやり取りは Telegram を通ります。はじめはオフです。",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "オンにすると、Phoenix を使っていることと動いているエージェントの数がプロフィールに表示されます。プロジェクト名とメッセージは送られません。",
    },
    telefon: {
      ad: "スマートフォン",
      aciklama: "同じネットワークでこのコンピューターに直接つながり、間にサーバーはありません。",
    },
  },
  parcalar: "音声と天気",
  parcalarNot:
    "音声モデルは大きいほうのインストーラーに含まれています。小さいほうでは、必要なときにダウンロードします。",
  whisper: "話したことを文字にします。",
  supertonic: "Phoenix の声。AI が作った声で、実在の人の声として示すことはできません。",
  ema: "トルコ語の女性の声。AI が設計したもので、実在の人の声ではありません。",
  hava_verisi: "天気のデータ。",
  sayfasi: (ad) => `${ad} のページを開く`,
  lisanslar: "ライセンス",
  kaynakAciklama: "Phoenix の GitHub ページを開きます。",
  paketAciklama: (sayi) =>
    `含まれる ${sayi} 個のパッケージと、ほかのプロジェクトから取り入れたコード。`,
  paketler: (sayi) => `パッケージ（${sayi}）`,
  alinan: "取り入れたコード",
  ara: "パッケージやライセンスを検索",
  paketYok: "この名前のパッケージはありません。",
  kapat: "閉じる",
};
