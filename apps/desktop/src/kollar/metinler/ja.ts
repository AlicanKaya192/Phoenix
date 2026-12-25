import type { KolMetinleri } from "./tr";

export const ja: KolMetinleri = {
  ac: "スレッドを開く",
  kapat: "スレッドを閉じる",
  durdur: "スレッドを停止",
  gorev: "チャットから渡された作業",
  cevapGeldi: (b) => `「${b}」から返答がありました`,
  surenler: (n) => `${n} 件のスレッドが作業中`,
  hepsi: "このチャットのスレッド",
  panel: (b) => `スレッド: ${b}`,
  yaz: "このスレッドに書く",
  gonder: "送信",
  gitmedi: "メッセージがスレッドに届きませんでした。もう一度お試しください。",
  arac: { basladi: "スレッドを開始", bakti: "スレッドを確認" },
  haller: {
    calisiyor: "作業中",
    onay: "許可待ち",
    sira: "順番待ち",
    askida: "一時停止",
    bitti: "完了",
    hata: "エラー",
    durduruldu: "停止済み",
  },
};
