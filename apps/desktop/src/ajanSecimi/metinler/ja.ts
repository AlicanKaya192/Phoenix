import type { SecimMetinleri } from "./tr";

export const ja: SecimMetinleri = {
  menu: "エージェントとモデル",
  hazir: "準備完了",
  denenmemis: "準備完了 · 未検証のバージョン",
  giris: "ログインが必要",
  kuruluDegil: "未インストール",
  surumEski: "非対応のバージョン",
  model: (n) => `${n} 個のモデル`,
  varsayilan: "既定",
  varsayilanModel: "既定のモデル",
  kendisiSecer: (cli) => `${cli} が自動で選択`,
  cipVarsayilan: (ajan) => `${ajan} · 既定のモデル`,
  yenile: "リストを更新",
  yukleniyor: (cli) => `${cli} のモデル一覧を取得中`,
  listeYok: "一覧なし",
  alinamadi: "モデル一覧を取得できませんでした",
  alinamadiAciklama: (cli) => `${cli} が一覧を返しませんでした。既定のモデルで開始できます。`,
  gez: "移動",
  sutun: "エージェント / モデル",
  sec: "選択",
  kapat: "閉じる",
};
