import type { SeslenmeMetinleri } from "./tr";

export const zh: SeslenmeMetinleri = {
  kime: "呼叫谁",
  onaGider: "会收到最后的回复和你写的内容",
  onunlaBaslar: "对话将由它开始",
  hazirDegil: (ad: string) => `${ad} 现在不可用。可以在“设置 › 账户与模型”中连接。`,
  turSuruyor: "要呼叫其他智能体，请等这一轮结束。",
  eklerGitmez: "图片和文件不会交给其他智能体。请移除后重新发送。",
};
