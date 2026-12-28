import type { CanliMetinleri } from "./tr";

export const ja: CanliMetinleri = {
  ad: "ライブのコードと結果",
  kod: "コード",
  sonuc: "結果",
  gizle: "隠す",
  onceki: "前へ",
  sonraki: "次へ",
  kodYok: "エージェントがファイルを書くと、コードがここに表示されます。",
  sonucYok:
    "エージェントがコマンドを実行すると、結果がここに表示されます。モデル学習の数値は線で描かれます。",
  calisiyor: "実行中…",
  ciktiYok: "出力なしで終了しました。",
  olcum: (ad, sayi) => `${ad}、${sayi} 個の値`,
};
