import type { KopmaMetinleri } from "./tr";

export const zh: KopmaMetinleri = {
  kapandi: (ad: string) => `${ad} 进程意外结束`,
  yenidenBaglandi: (sayi: number) => `已重新连接 · 记录完整，共 ${sayi} 个事件`,
  yaridaKaldi: "已中断",
  baslik: (sayi: number) => (sayi === 1 ? "一次工具调用被中断" : `${sayi} 次工具调用被中断`),
  seninKararin: (ad: string) => `${ad} · 由你决定`,
  aciklama: () =>
    "进程结束时调用仍在运行，无法得知完成了多少。Phoenix 绝不会自行重新运行被中断的调用。",
  yenidenCalistir: "重新运行",
  baskaSoyle: "不，不要运行；我来写接下来做什么",
  yinelendi: "已要求重新运行",
  yinelenmedi: "未重新运行",
  surdurulemedi: (ad: string) => `${ad} 会话无法从中断处继续`,
  surdurulemediAciklama:
    "Phoenix 在这一轮中未能重新连接。聊天记录仍在，没有删除任何内容。如果你发送新消息，它会再试一次。",
  yeniOturum: "开始新会话",
};
