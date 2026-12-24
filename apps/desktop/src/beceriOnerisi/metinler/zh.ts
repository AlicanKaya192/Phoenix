import type { OneriMetinleri } from "./tr";

export const zh: OneriMetinleri = {
  baslik: (ad) => `技能建议：${ad}`,
  ne: "智能体从完成的工作中总结出一个方法。如果你不添加，就不会保存任何内容。",
  incele: "查看",
  kapat: "收起内容",
  yokSay: "忽略",
  ekle: "添加到 Phoenix",
  eklendi: "已添加",
  yokSayildi: "已忽略",
  eklenemedi: "技能未添加",
  grup: "技能建议",
  ayar: "允许智能体建议技能",
  ayarAciklama:
    "当 Claude、Codex 或 Gemini 从完成的工作中发现以后还能用的方法时，会在对话中以卡片显示。你添加之前不会保存任何内容。对之后开始的对话生效。",
};
