import type { AdaSorMetinleri } from "./tr";

export const ja: AdaSorMetinleri = {
  yerTutucu: "Phoenix に質問",
  devam: "続ける",
  gonder: "質問する",
  kapat: "閉じる（Esc）",
  yeni: "新しい質問",
  secim: (secili) => `AI とモデル：${secili}`,
  yer: (secili) => `作業場所：${secili}`,
  yerler: "作業場所",
  projesiz: "プロジェクトなし",
  projeGerek: (ajan) =>
    `${ajan} はプロジェクトなしでは動けません。一つのフォルダーにとどめる方法がないためです。Phoenix でプロジェクトを開くか、別の AI を選んでください。`,
  kaydedilir: "vault に記録する",
  kaydedilmez: "vault に記録しない",
  baslamadi: "チャットを開始できませんでした。AI の準備ができているか Phoenix で確認してください。",
  gitmedi: "メッセージを送信できませんでした。もう一度試すか、チャットで開いてください。",
  bilgisayarAcik: "コンピューターを使える",
  bilgisayarKapali: "コンピューターを使えない",
  bilgisayarOlmadi: "変更できませんでした。理由は Phoenix の設定のセキュリティで確認できます。",
  ayar: {
    ad: "アイランドで質問",
    aciklama:
      "どのプログラムでも、このキーを短く押せば文字で、押し続ければ声で質問できます。離すと送信され、答えはアイランドに表示されます。マイクは押している間だけオンになります。チャットは Phoenix に残り、画面は送信されません。",
    baskasinda: "別のプログラムがこのキーを使っています。ほかのキーを選んでください。",
    yok: "このシステムではまだ使えません。",
    adaKapali: "アイランドがオフの間は使えません。",
    tuslar: {
      kapali: "オフ",
      ctrl_shift: "Ctrl + Shift + スペース",
      alt: "Alt + スペース",
      ctrl_alt: "Ctrl + Alt + スペース",
    },
  },
};
