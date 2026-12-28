import type { DikteMetinleri } from "./tr";

export const ja: DikteMetinleri = {
  sesleYaz: "音声で入力",
  dil: "音声入力の言語",
  dilAciklama: "メッセージ欄のマイクに話す言語です。",
  aciliyor: "マイクを開いています…",
  ilkYazi:
    "聞いています。最初の文字が出るまで数秒かかることがあります。そのまま話し続けてください。",
  dinliyor: "聞いています。間を置くたびに入力されます。終えるには Esc かマイクを押してください。",
  bitiyor: "最後の言葉を入力しています…",
  dosyaYok: (boyut) =>
    `音声で入力するには、先に聞き取りモデルのダウンロードが必要です：${boyut}、一度だけ、huggingface.co から。声はこのコンピューターで文字に変換され、保存されません。`,
  sorun: {
    no_microphone: "マイクが見つかりません。接続してからもう一度お試しください。",
    gone: "聞き取りが予期せず止まりました。入力された文字は残っています。もう一度始められます。",
    baslamadi: "聞き取りを始められませんでした。もう一度お試しください。",
  },
};
