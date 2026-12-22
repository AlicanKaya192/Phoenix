import type { SesMetinleri } from "./tr";

export const ja: SesMetinleri = {
  grup: "通知音",
  durum: { acik: "オン", kapali: "オフ" },
  aciklama: "オフのあいだは、何が起きても音は鳴りません。",
  secenekler: "音の設定",
  olaylar: {
    onay: "許可待ち",
    bitti: "完了",
    hata: "エラー",
    mesaj: "エージェント間のメッセージ",
  },
  sesler: {
    "kisa-can": "短いベル",
    yumusak: "やわらかい音",
    "iki-vurus": "ノック 2 回",
    yok: "なし",
  },
  dinle: (olay) => `試聴: ${olay}`,
  ozelZil: "自分の音",
  ozelZilAciklama:
    "このコンピューターで選んだ音声ファイルだけです。アドレスやダウンロードは使えません。",
  dosyaSec: "ファイルを選ぶ",
  duzey: "音量",
  sorunlar: {
    missing: "選んだファイルが見つかりません。",
    unreadable: "ファイルが壊れているか、読み取れません。",
    too_large: "ファイルが大きすぎます。上限は 2 MB です。",
    unsupported: "再生できるのは WAV と MP3 だけです。",
    failed: "Phoenix はファイルを開けませんでした。",
  },
  hazirDonuldu: "代わりに内蔵の音が鳴ります。",
};
