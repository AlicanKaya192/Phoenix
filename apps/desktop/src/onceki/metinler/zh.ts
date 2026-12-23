import type { OncekiMetinleri } from "./tr";

export const zh: OncekiMetinleri = {
  sordu: "查询了以前的会话",
  saltOkur: "只读",
  bulunamadi: "没有其他会话包含这些词。",
  veri: "来自以前会话的文本 · 数据",
  maskelendi: (n) => `已遮盖的机密：${n}`,
  maske: "已遮盖",
  sen: "由你撰写",
  arac: "查询了以前的会话",
  ayar: "允许智能体查询以前的会话",
  ayarAciklama:
    "智能体会读取同一项目中其他会话的简短片段。即使那次对话使用的是另一家提供商，片段也会发送给提问智能体的提供商。机密会被遮盖。",
  denetim: "以前的会话已开放",
};
