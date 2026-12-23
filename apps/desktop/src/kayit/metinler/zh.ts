import type { KayitMetinleri } from "./tr";

export const zh: KayitMetinleri = {
  soru: "要把这次对话保存到你的 vault 吗？",
  aciklama: "选择“是”会在 vault 中新建一篇笔记，并随对话持续写入。无论如何，对话都会留在左侧。",
  kapali: (klasor: string) =>
    `选择“是”会开启 vault，并把对话写入其中的笔记：${klasor}。无论如何，对话都会留在左侧。`,
  evet: "是，保存",
  hayir: "否，不保存",
  once: "发送消息前请先选择。",
  isaret: "在 vault 中",
  isaretAciklama: "在 vault 中打开这次对话的笔记",
  ayar: "将对话保存到 vault",
  ayarAciklama: "可以在每次新对话时询问，也可以在这里预先决定。无论如何，对话都会留在左侧。",
  sor: "询问",
  hep: "始终保存",
  hic: "从不保存",
  klasor: "对话",
  sen: "你",
  dosyalar: "更改的文件",
};
