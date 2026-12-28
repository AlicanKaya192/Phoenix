import type { BilgisayarMetinleri } from "./tr";

export const ja: BilgisayarMetinleri = {
  baslik: "コンピューターの使用",
  ayar: "エージェントが他のプログラムで作業できるようにする",
  aciklama:
    "Claude、Codex、Gemini は、許可したプログラムのウィンドウを見て、クリックや入力をします。開いているチャットでは次のメッセージから、Codex では新しいチャットでのみ有効です。",
  kipler: {
    off: "オフ",
    ask_every_action: "操作のたびに確認",
    ask_risky_only: "危険なときだけ確認",
  },
  sinirlar: [
    "どのプログラムに入るかは、チャットごとに確認します。",
    "Phoenix、ターミナル、システム設定、パスワード管理ソフトは、下で許可するまで開けません。",
    "エージェントは、下で許可するまでパスワード欄に入力できません。その中身も見えません。画像では覆われます。Phoenix はプログラムが伝える情報で欄を見分けます。",
    "送信、削除、購入に見えるボタンは先に確認します。Phoenix はプログラムが示す名前でボタンを見分けるため、紛らわしい名前には気づけません。",
    "ウィンドウの画像はエージェントのモデルに送られ、エージェントのプログラムが自身の記録に残すことがあります。",
    "どのプログラムにいても、Ctrl+Alt+Esc ですべてすぐに閉じます。",
  ],
  acik: (ajan) => `${ajan} は他のプログラムで作業できます`,
  gosterir: (ajan) => `${ajan} は画面上で示せますが、操作はできません`,
  kapat: "停止",
  kart: {
    guide: (ajan, uygulama) => `${ajan} が ${uygulama} で案内しようとしています`,
    open: (ajan, uygulama) => `${ajan} が ${uygulama} を使おうとしています`,
    click: (ajan, uygulama) => `${ajan} が ${uygulama} でクリックしようとしています`,
    drag: (ajan, uygulama) => `${ajan} が ${uygulama} でドラッグまたは描画しようとしています`,
    type: (ajan, uygulama) => `${ajan} が ${uygulama} に入力しようとしています`,
    press: (ajan, uygulama) => `${ajan} が ${uygulama} でキーを押そうとしています`,
  },
  riskli: "危険の可能性",
  rehberNotu:
    "許可すると、このチャットはそのウィンドウを見て、画面に印を表示します。クリックや入力はできません。",
  acmaNotu:
    "許可すると、このチャットはそのプログラムのウィンドウと、そこに表示されているすべてを見ます。いつでも停止できます。",
  yazilacak: "入力する内容",
  programinAdi: "プログラムが示す名前：",
  adYok: "プログラムはこの場所の名前を示していません。",
  adimlar: {
    guide: "案内を要求",
    point: "場所を示した",
    apps: "プログラムを確認",
    open: "プログラムを要求",
    look: "ウィンドウを確認",
    click: "クリック",
    drag: "ドラッグ",
    type: "入力",
    press: "キーを押下",
    scroll: "スクロール",
  },
};
