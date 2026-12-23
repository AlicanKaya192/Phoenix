import type { OncekiMetinleri } from "./tr";

export const ja: OncekiMetinleri = {
  sordu: "以前のセッションに確認しました",
  saltOkur: "読み取り専用",
  bulunamadi: "これらの語を含む別のセッションはありません。",
  veri: "以前のセッションのテキスト・データ",
  maskelendi: (n) => `伏せた秘密情報: ${n}`,
  maske: "伏せ字",
  sen: "あなたが書いた文",
  arac: "以前のセッションに確認",
  ayar: "エージェントが以前のセッションを参照できるようにする",
  ayarAciklama:
    "エージェントは同じプロジェクトの別のセッションから短い部分を読みます。その会話が別のプロバイダーとのものでも、尋ねたエージェントのプロバイダーに送られます。秘密情報は伏せられます。",
  denetim: "以前のセッションを公開中",
};
