import type { GozlemciMetinleri } from "./tr";

export const zh: GozlemciMetinleri = {
  baslik: "观察智能体",
  ayar: "让第二个模型观察工具调用",
  aciklama: "发现可疑情况时，它会在聊天中写下警告。",
  modelYok: "请先选择模型。",
  model: "模型",
  modelAciklama:
    "使用本地模型时，任何内容都不会离开这台电脑。Codex 和 Gemini 无法在不带工具的情况下提问，因此不能选择。",
  yerelYok: "在设置中开启的本地模型也会显示在这里。",
  claude: "Claude Haiku",
  not: "它只会警告：不授予许可，也不停止命令。模型会收到最近的消息和工具调用；机密会被隐藏，工具的输出不会发送。",
  sinir: "每天最多向 Claude 提问 200 次。",
  politika: "策略关闭了观察者。",
  degismedi: "观察者未更改",
  okunamadi: "无法读取观察者",
  sorun: {
    no_model: "请先选择模型。",
    model_not_allowed: "该模型未开启，或其提供商不被允许。",
    locked_by_policy: "这台电脑的策略文件不允许这样做。",
  },
  uyari: {
    baslik: "要用 Claude 开启观察者吗？",
    ne: "智能体工作时，Claude Haiku 会查看它们在做什么并提醒你。",
    risk: "工具调用和最近的消息会发送给另一个模型，其中也包括 Codex 和 Gemini 的聊天；用量计入你的 Claude 账户。",
    koruma: "保护",
    korumalar: [
      "文本会先经过机密扫描。",
      "工具的输出不会发送；调用中的长文本会被截断。",
      "观察者不能许可或停止任何操作。",
    ],
    vazgec: "取消",
    ac: "仍要开启",
    kapat: "关闭",
  },
  kart: "观察者警告",
  kartNotu: (model) => `${model} · 仅为警告，工作未被停止`,
  bakamadi: {
    no_answer: "观察者无法查看这项工作：模型没有给出可读的回答。",
    day_limit: "观察者无法查看这项工作：今天向 Claude 提问的 200 次已用完。",
    model_gone: "观察者无法查看这项工作：所选的本地模型已不再开启。",
  },
};
