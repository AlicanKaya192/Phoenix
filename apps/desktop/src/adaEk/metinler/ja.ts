import type { EkMetinleri } from "./tr";

export const ja: EkMetinleri = {
  hazir: "すぐ使えるコマンド",
  komutlar: {
    goruntu: "スクリーンショットを撮る",
    masaustu: "デスクトップを表示",
    indirilenler: "ダウンロードを開く",
    belgeler: "ドキュメントを開く",
    sessiz: "音を消す",
    duraklat: "音楽を一時停止",
    kilitle: "コンピューターをロック",
  },
  ipucu: "英語で書いたり話したりしてもできます：“volume to 30”、“open Paint”。",
  olmadi: "実行できませんでした。",
  pano: "コピー履歴",
  panoBos: "まだ何もコピーしていません。",
  maskeli: "•••• 非表示",
  kopyala: "もう一度コピー",
  unut: "リストから外す",
  hepsiniUnut: "履歴を消去",
  yapilacaklar: "やること",
  listeBos: "リストは空です。",
  yeniSatir: "新しい項目",
  ekle: "追加",
  sil: "削除",
  listeDolu: "リストは 50 件までです。先に 1 件削除してください。",
  gizli: "本文は非表示",
  ayar: {
    grup: "アイランドの追加表示",
    bildirimler: "ほかのアプリの通知",
    bildirimlerAciklama: "選んだアプリに通知が届くとアイランドに表示されます。",
    programYok: "今は通知のあるアプリがありません。届くとここに表示されます。",
    izinYok:
      "Windows が通知の読み取りを許可していません。Windows の設定の「プライバシー」「通知」で許可できます。",
    yenile: "更新",
    metniGizle: "通知の本文を隠す",
    metniGizleAciklama:
      "アイランドにはアプリ名と件数だけが表示されます。オフにしても認証コードは隠れたままです。",
    pano: "コピー履歴",
    panoAciklama: "最近コピーしたものをアイランドからもう一度コピーできます。",
    yapilacaklar: "やること",
    yapilacaklarAciklama:
      "短いリストがアイランドに表示されます。このコンピューターの外には出ません。",
    uyari: {
      panoBaslik: "コピー履歴をオンにしますか？",
      panoNe:
        "コピーしたテキストは、パスワードも含めて、Phoenix が開いている間は履歴に残ることがあります。",
      bildirimBaslik: "アイランドに通知を表示しますか？",
      bildirimNe: "Phoenix は選んだアプリの Windows 通知を読み取ります。",
      ac: "オンにする",
      panoKoruma: [
        "非公開とされたコピーは記録しません",
        "キーのように見えるテキストは保存せず、隠して表示します",
        "履歴はファイルに書き込まれず、Phoenix を閉じると消えます",
      ],
      bildirimKoruma: [
        "選んだアプリだけ",
        "通知は保存されず、エージェントにも渡りません",
        "本文は最初は隠れています",
      ],
    },
  },
  sonKopya: (sayi) => `最近のコピー ${sayi} 件`,
  bittiSayisi: (biten, hepsi) => `${hepsi} 件中 ${biten} 件完了`,
  eklendi: (metin) => `リストに追加しました：${metin}`,
  yeniBildirim: (program, sayi) => `${program} · 新しい通知 ${sayi} 件`,
};
