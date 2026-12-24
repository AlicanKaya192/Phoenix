import type { OneriMetinleri } from "./tr";

export const ja: OneriMetinleri = {
  baslik: (ad) => `スキルの提案：${ad}`,
  ne: "エージェントが完了した作業から手法をまとめました。追加しなければ何も保存されません。",
  incele: "確認する",
  kapat: "本文を閉じる",
  yokSay: "無視",
  ekle: "Phoenix に追加",
  eklendi: "追加済み",
  yokSayildi: "無視しました",
  eklenemedi: "スキルは追加されませんでした",
  grup: "スキルの提案",
  ayar: "エージェントによるスキルの提案を許可",
  ayarAciklama:
    "Claude、Codex、Gemini が完了した作業から再利用できる手法を見つけると、チャットにカードで表示します。追加するまで何も保存されません。これから始めるチャットに適用されます。",
};
