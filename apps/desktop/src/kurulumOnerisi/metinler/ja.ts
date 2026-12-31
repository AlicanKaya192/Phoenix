import type { KurulumMetinleri } from "./tr";

export const ja: KurulumMetinleri = {
  ekleme: "追加しない",
  eklendi: "追加済み",
  eklenmedi: "追加なし",
  ajan: {
    baslik: (ad) => `エージェントの提案：${ad}`,
    model: "モデル",
    yetkiler: "権限",
    sec: "モデルと権限をここで選びます。後から「設定 › エージェント」でも変更できます。",
    nerede: "「設定 › エージェント」にあります。変更や削除もそこでできます。",
    roluAc: "自己紹介をすべて表示",
    roluKapat: "自己紹介を閉じる",
    ekle: "追加",
    eklenemedi: "エージェントは追加されませんでした",
    adAlinmis: "同じ名前のエージェントがすでにあります。",
  },
  kaynak: {
    baslik: "GitHub のスキル",
    sor: "エージェントがこのアドレスのスキルを見ようとしています。「見る」を押すまで Phoenix は接続しません。",
    bak: "見る",
    bakma: "見ない",
    yenidenBak: "もう一度見る",
    bakiliyor: "Phoenix がこのアドレスのスキルを確認しています…",
    uyari:
      "これらは他の人が書いたもので、誰も確認していません。エージェントは追加したスキルの本文に従います。先に本文を読んでください。",
    yok: "このアドレスにスキルはありません。",
    ulasilamadi:
      "アドレスに接続できませんでした。リポジトリは公開されている必要があります。接続も確認してください。",
    zatenVar: "すでにあります",
    gosterilemiyor:
      "本文の一部がそのまま表示されていません。伏せられたパスワードの例か、見えない文字の可能性があります。それでも追加できます。",
    disarida: (n) =>
      `ほかに ${n.toLocaleString("ja")} 件のスキルがありますが、ここには表示されていません。エージェントにフォルダーを指定するよう頼んでください。`,
    secilenleriEkle: "選択したものを追加",
    eklenenler: (adlar) => `追加：${adlar}。これから始めるチャットで使われます。`,
    eklenemedi: "追加されなかったものがあります",
    yapilamadi: "実行できませんでした",
  },
};
