import type { BaglamMetinleri } from "./tr";

export const ja: BaglamMetinleri = {
  baslik: "コンテキスト",
  kullanilmis: (n: number) => `${n}% 使用中`,
  olculmedi: "コンテキストはまだ計測されていません。",
  yeniSohbet: "チャットを始めると、コンテキストの使用量がここに表示されます。",
  dokumYok: (ajan: string) => `${ajan} はコンテキストの内訳を知らせません。`,
  esige: (n: string) => `自動圧縮まで ${n} トークン`,
  esik: "自動圧縮のしきい値",
  esikOtomatik: "自動",
  esikAciklama:
    "低い値ほど利用上限の消費が少なくなり、古いメッセージが早めに要約されます。すべてのチャットに適用されます。",
  sikistir: "チャットを圧縮",
  sikistirilamadi: "チャットを圧縮できませんでした。これまでどおり続きます。",
  sikistirildi: "コンテキストを圧縮しました",
  sonradan: "必要時に読み込み",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "システムプロンプト",
    system_tools: "システムツール",
    mcp_tools: "MCP ツール",
    mcp_instructions: "MCP サーバーの指示",
    custom_agents: "カスタムエージェント",
    memory_files: "メモリファイル",
    skills: "スキル",
    messages: "メッセージ",
    autocompact_buffer: "圧縮用の予約",
    free_space: "空き領域",
  },
};
