import type { SecimMetinleri } from "./tr";

export const zh: SecimMetinleri = {
  menu: "智能体和模型",
  hazir: "就绪",
  denenmemis: "就绪 · 版本未经测试",
  giris: "需要登录",
  kuruluDegil: "未安装",
  surumEski: "版本不受支持",
  model: (n) => `${n} 个模型`,
  varsayilan: "默认",
  varsayilanModel: "默认模型",
  kendisiSecer: (cli) => `由 ${cli} 自行选择`,
  cipVarsayilan: (ajan) => `${ajan} · 默认模型`,
  yenile: "刷新列表",
  yukleniyor: (cli) => `正在获取 ${cli} 的模型列表`,
  listeYok: "没有列表",
  alinamadi: "无法获取模型列表",
  alinamadiAciklama: (cli) => `${cli} 没有返回列表。你可以用默认模型开始。`,
  gez: "移动",
  sutun: "智能体 / 模型",
  sec: "选择",
  kapat: "关闭",
};
