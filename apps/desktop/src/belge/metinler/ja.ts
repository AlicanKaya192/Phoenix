import type { BelgeMetinleri } from "./tr";

export const ja: BelgeMetinleri = {
  yorum: "コメント",
  yerTutucu: "ここをどう変えますか？",
  gonder: (ajan) => `${ajan} に送信`,
  vazgec: "キャンセル",
  gitmedi: "コメントを送信できませんでした。書いた内容は残っています。",
  modelSonra: "エージェントは作業中です。別のモデルは次のターンから使われます。",
  ipucu: "箇所をクリックして変更内容を書くと、そこだけが変更されます。",
  duzenlemeIpucu: "場所をクリックして書式を直接変えるか、何を変えるかを書いてください。",
  kaydedilmedi: "変更は保存されませんでした。その間に文書が変わりました。これが現在の内容です。",
  bicim: "書式",
  bicimler: { kalin: "太字", italik: "斜体", baslik: "見出し", liste: "リスト" },
  baglanti: "リンク",
  adres: "リンク先のアドレス",
  baglantiYap: "リンクを付ける",
  genislik: "パネルの幅",
  genislikIpucu: "ドラッグで幅を変更、ダブルクリックで元に戻す",
};
