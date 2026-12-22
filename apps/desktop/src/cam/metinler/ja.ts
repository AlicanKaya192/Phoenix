import type { CamMetinleri } from "./tr";

export const ja: CamMetinleri = {
  grup: "背景とガラス",
  anahtar: "背景画像とガラス効果",
  anahtarAciklama:
    "ウィンドウの後ろに画像を置き、チャットとサイドバーをすりガラスにします。初期設定はオフです。",
  saydamlikAzaltilmis:
    "システムで透明効果を減らす設定になっているため、現在ガラス効果は適用されていません。",
  onizleme: "プレビュー",
  ornek: {
    oturumlar: "セッション",
    seciliOturum: "レッスンの戻るボタン",
    ikinciOturum: "ライブスキーマ：SQL レッスン",
    ucuncuOturum: "CHANGELOG 2.1.1 の下書き",
    anaMetin: "本文はガラスの上でこう見えます",
    ikincilMetin: "補助テキスト：時刻、ヒント、状態の行",
    opak: "コード、差分、承認の枠は不透明のままです",
    yaz: "Phoenix にメッセージを書く",
  },
  okunurluk: "読みやすさ",
  okunurlukNotu: "選んだ画像の最も読みにくい場所で",
  anaMetin: "本文",
  ikincilMetin: "補助テキスト",
  esik: (oran: string) => `${oran} 以上が必要です（WCAG AA）。最低の覆いはこれをもとに計算します。`,
  gorsel: "画像",
  gorselNotu: "このパソコンから。インターネットには送りません",
  manzaralar: { "kor-vadisi": "残り火の谷", "ogle-yaylasi": "真昼の高原" },
  dosyadanSec: "ファイルから選ぶ",
  bulunamadi: (dosya: string) => `${dosya} が見つかりません`,
  acilamadi: (dosya: string) => `${dosya} を開けません`,
  ortuCekildi: {
    karsit: "この画像にはとても明るい場所ととても暗い場所があります。",
    diger: "この画像にはもっと濃い覆いが必要です。",
    sonuc: (taban: string) =>
      `覆いが ${taban} を下回ると補助テキストが読めなくなります。最低の覆いを引き上げ、覆いをその値に合わせました。`,
  },
  dosyaSorunlari: {
    missing: { baslik: "選んだファイルが元の場所にありません。", aciklama: "" },
    unreadable: {
      baslik: "画像を開けませんでした。",
      aciklama: "ファイルが壊れているか、読み取れません。",
    },
    too_large: { baslik: "画像が大きすぎます。", aciklama: "20 MB、6400 万画素までです。" },
    unsupported: {
      baslik: "このファイルは使えません。",
      aciklama: "開けるのは PNG、JPEG、WebP の画像だけです。",
    },
    failed: {
      baslik: "画像を取得できませんでした。",
      aciklama: "Phoenix がファイルにアクセスできませんでした。",
    },
  },
  hazirDonuldu: "用意された画像に戻しました。",
  yenidenSec: "選び直す",
  ortu: "覆い",
  ortuNotu: "値が低いほど画像がよく見えます",
  taban: (yuzde: string) => `最低 ${yuzde}`,
  bulaniklik: "ぼかし",
  camNerede: "ガラスにする場所",
  yer: { hepsi: "チャットとサイドバー", kenar: "サイドバーのみ" },
  dip: "コード、差分、承認の枠、入力欄は常に不透明です。最低の覆いは、選んだ画像の最も明るい場所と最も暗い場所から計算され、それより下げられません。",
};
