import type { BaglantiMetinleri } from "./tr";

export const ja: BaglantiMetinleri = {
  ilkBaslik: "始めるにはエージェントを接続してください",
  baslik: "エージェントを接続",
  kopukBaslik: "現在、接続中のエージェントはありません",
  kopukAciklama: "セッションは残っています。エージェントを接続すると、続きから再開できます。",
  hazir: "準備完了",
  girisGerekli: "ログインが必要",
  kuruluDegil: "未インストール",
  desteklenmiyor: "非対応のバージョン",
  denenmemis: "未検証のバージョン",
  pathteYok: "PATH にありません",
  girisYapildi: "ログイン済み",
  hazirMetni: "接続しました。使用量は最初の返答とともにサイドバーに表示されます。",
  girisMetni: (urun) =>
    `ログインは ${urun} 自身の画面で行います。完了するとカードは自動で更新されます。`,
  yokMetni:
    "このコンピューターでは見つかりませんでした。Phoenix は自動ではインストールせず、ブラウザーでインストールページを開きます。",
  eskiMetni: (kurulu, enAz) =>
    `インストール済みは ${kurulu}、必要なのは ${enAz} 以上です。CLI を更新するまでセッションは開始されません。`,
  yeniMetni: (denenen) =>
    `検証済みの最新バージョンは ${denenen} です。接続はできますが、認識できない権限の要求が届くとセッションは停止します。`,
  basla: (ad) => `${ad} で始める`,
  nasilGuncellerim: "更新方法",
  uyariylaBaglan: "警告を承知で接続",
  yerTutucu: "入力するには、まずエージェントを接続してください",
  ipucu: (proje) => `${proje} · 権限: 毎回確認`,
  ajanBagliDegil: "エージェント未接続",
  hazirYok: "準備完了 0",
  bagliAjanYok: "接続中のエージェントなし",
};
