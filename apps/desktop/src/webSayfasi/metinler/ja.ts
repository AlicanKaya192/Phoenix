import type { WebSayfasiMetinleri } from "./tr";

export const ja: WebSayfasiMetinleri = {
  baslik: "Phoenix をブラウザーで開く",
  ayar: "ブラウザーのタブを許可する",
  aciklama:
    "このコンピューターのブラウザーのタブで Phoenix を使えます。Phoenix 自体は開いたままにしてください。",
  adres: "新しいタブ",
  adresAciklama: (adres) => `${adres} で開きます。入れるのはこのボタンからだけです。`,
  portYok: "空いているポートが見つかりません。オフにしてからもう一度オンにしてください。",
  ac: "ブラウザーで開く",
  karar: "タブで許可と設定変更をできるようにする",
  kararAciklama:
    "オフの間は、許可カードへの回答と設定の変更は Phoenix のウィンドウだけで行います。オンにすると、タブの前にいる人は誰でもあなたの名前で許可できます。",
  sekmeler: (sayi) => `${sayi} 個のタブを許可済み`,
  sekmelerAciklama: "外したタブはチャットを閉じます。戻るにはもう一度開いてください。",
  cikar: "すべて外す",
  uyari: {
    baslik: "ブラウザーのタブを許可する",
    ne: "開いたタブは、チャットを読み、メッセージを書き、新しいチャットを始めます。",
    risk: "タブを開いたままにすると、コンピューターの前に座った人は誰でもチャットを見られます。",
    koruma: "保護",
    korumalar: [
      "127.0.0.1 のみ。ネットワーク上のほかの機器は接続できません",
      "タブは、1 回だけ、1 分間有効なアドレスで入ります",
      "ほかのウェブページやプログラムは入れません",
      "あなたが開かないかぎり、許可と設定は Phoenix のウィンドウに残ります",
    ],
    vazgec: "キャンセル",
    ac: "オンにする",
    kapat: "閉じる",
  },
  okunamadi: "ブラウザーの設定を読み取れませんでした",
  degismedi: "ブラウザーの設定は変わりませんでした",
  acilamadi: "タブを開けませんでした",
  sorun: {
    locked_by_policy: "このコンピューターのポリシーファイルで許可されていません。",
    not_open: "ページは今閉じています。オフにしてからもう一度オンにしてください。",
    no_files: "ページのファイルが見つかりません。Phoenix を再起動してください。",
  },
  politika: "ポリシーによりブラウザーのタブはオフです。",
  denetimKarar: "タブで許可できます",
  sekme: {
    penceredeCevapla: "Phoenix のウィンドウで回答してください",
    pencerede: "これは Phoenix のウィンドウで行います。",
    yetki: (yol) =>
      `このタブはチャットの読み書きができます。許可と設定もここで使うには、Phoenix のウィンドウの「${yol}」で許可してください。`,
    kabuk: "コンピューターでウィンドウを開く操作は、ブラウザーでは使えません。",
    kapat: "閉じる",
    disarida: "このタブは許可されていません",
    disaridaAciklama: (yol) =>
      `Phoenix のウィンドウで「${yol}」を開き、「ブラウザーで開く」を押してください。アドレスは 1 回だけ使えます。タブを再読み込みしても外れません。`,
    kopuk: "Phoenix に接続できません",
    kopukAciklama:
      "Phoenix が閉じているか、ブラウザーからのアクセスがオフになっている可能性があります。Phoenix を開き、そこからこのタブを開き直してください。",
  },
};
