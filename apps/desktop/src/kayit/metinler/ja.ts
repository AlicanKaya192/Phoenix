import type { KayitMetinleri } from "./tr";

export const ja: KayitMetinleri = {
  soru: "このチャットを vault に保存しますか？",
  aciklama:
    "「はい」を選ぶと vault にノートが作られ、チャットが進むたびに書き込まれます。どちらでもチャットは左側に残ります。",
  kapali: (klasor: string) =>
    `「はい」を選ぶと vault がオンになり、チャットがそこのノートに書き込まれます：${klasor}。どちらでもチャットは左側に残ります。`,
  evet: "はい、保存する",
  hayir: "いいえ、保存しない",
  once: "メッセージを送る前に選んでください。",
  isaret: "vault に保存",
  isaretAciklama: "このチャットのノートを vault で開く",
  ayar: "チャットを vault に保存",
  ayarAciklama:
    "新しいチャットのたびに確認するか、ここであらかじめ決められます。どちらでもチャットは左側に残ります。",
  sor: "確認する",
  hep: "常に保存",
  hic: "保存しない",
  klasor: "チャット",
  sen: "あなた",
  dosyalar: "変更されたファイル",
};
