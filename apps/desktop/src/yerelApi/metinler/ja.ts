import type { YerelApiMetinleri } from "./tr";

export const ja: YerelApiMetinleri = {
  baslik: "ローカル API",
  ayar: "このコンピューターのスクリプトが Phoenix に問い合わせることを許可",
  aciklama:
    "自分で書いたスクリプトがチャットを読んだり、起きたことを聞いたりします。チャットの開始、メッセージの送信、許可はできません。",
  adres: "アドレス",
  adresAciklama: "このコンピューターからのみ接続できます。",
  portYok: "空いているポートがありません。オフにしてからもう一度オンにしてください。",
  anahtarlar: {
    read: { ad: "読み取りキー", aciklama: "チャットの一覧、状態、書かれた内容を読みます。" },
    notify: {
      ad: "通知キー",
      aciklama: "何かが起きたことだけを知ります。書かれた内容は見えません。",
    },
  },
  yok: "未作成",
  olustur: "作成",
  yenile: "更新",
  yenileIpucu: "新しいキーを作成します。古いキーはすぐに無効になります。",
  kaldir: "削除",
  kopyala: "コピー",
  kopyalandi: "コピーしました",
  kasa: "キーは OS のキーチェーンに保存されます。",
  nasil: (baslik) => `スクリプトは ${baslik} ヘッダーでキーを送ります。問い合わせできる内容：`,
  sorular: {
    status: "作業中のエージェント数と、あなたを待っている数",
    sessions: "チャットとその状態",
    messages: "チャットに書かれた内容",
    events: "起きたことをリアルタイムで受信（通知キーを使用）",
  },
  sohbetYeri: "チャット",
  uyari: {
    baslik: "ローカル API をオンにする",
    ne: "キーを知っているプログラムは、このコンピューターで動いている限り Phoenix に問い合わせできます。",
    risk: "読み取りキーを手に入れたプログラムは、すべてのチャットを読めます。自分のスクリプトだけに渡してください。",
    koruma: "保護",
    korumalar: [
      "127.0.0.1 のみ。ネットワーク上の他の端末は接続できません",
      "ウェブページはキーを知っていても拒否されます",
      "読み取りと通知は別々のキー。作成するまでどちらも存在しません",
      "どのキーでも作業の開始や許可はできません",
    ],
    vazgec: "キャンセル",
    ac: "オンにする",
    kapat: "閉じる",
  },
  okunamadi: "ローカル API を読み取れませんでした",
  degismedi: "ローカル API は変更されませんでした",
  sorun: {
    locked_by_policy: "このコンピューターのポリシーファイルが許可していません。",
    vault_failed: "OS のキーチェーンが応答しませんでした。",
    key_missing: "このキーはもうありません。作成し直してください。",
  },
  politika: "ポリシーによりローカル API はオフです。",
  denetimOkur: "読み取りキーあり",
};
