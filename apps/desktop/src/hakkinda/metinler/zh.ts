import type { HakkindaMetinleri } from "./tr";

export const zh: HakkindaMetinleri = {
  ne: "用你自己的账户，在一个窗口里运行 Claude、Codex 和 Gemini。",
  kopyala: "复制版本信息",
  kopyalandi: "已复制",
  kopyalanamadi: "无法复制",
  giden: "哪些内容会发送到互联网",
  gidenler: {
    phoenix: {
      ad: "Phoenix 本身",
      aciklama: "不发送使用数据，也不发送崩溃报告。没有收集你数据的 Phoenix 服务器。",
    },
    surum: {
      ad: "检查更新",
      aciklama: "向 github.com 查询是否有新版本，不发送任何与你有关的内容。可在本页关闭。",
    },
    ajan: {
      ad: "你写给智能体的内容",
      aciklama:
        "你的消息、附加的文件以及智能体读取的内容，会发送到所选智能体的服务：Claude 对应 Anthropic，Codex 对应 OpenAI，Gemini 对应 Google。使用这台电脑上的模型时，这些都不会离开电脑。",
    },
    ses: {
      ad: "你的声音",
      aciklama: "在这台电脑上转成文字，不保留录音。文字会像你输入的消息一样发给智能体。",
    },
    hava: {
      ad: "天气",
      aciklama: "用语音询问时，城市的名称和位置以及日期会发送到 open-meteo.com。",
    },
    model: { ad: "语音模型", aciklama: "由你下载时从 huggingface.co 获取，之后无需联网即可使用。" },
    beceri: { ad: "搜索技能", aciklama: "在 GitHub 上搜索技能时，你输入的词会发送到 github.com。" },
    telegram: { ad: "Telegram", aciklama: "连接后，你与机器人的对话会经过 Telegram。默认关闭。" },
    discord: {
      ad: "Discord",
      aciklama:
        "开启后，你的个人资料会显示正在使用 Phoenix 以及有多少智能体在工作。不会发送项目名称和消息。",
    },
    telefon: { ad: "你的手机", aciklama: "在同一网络中直接连接这台电脑，中间没有服务器。" },
  },
  parcalar: "语音和天气",
  parcalarNot: "语音模型随较大的安装包附带；使用较小的安装包时，在你需要时下载。",
  whisper: "把你说的话转成文字。",
  supertonic: "Phoenix 的声音。由 AI 生成，不得冒充真人的声音。",
  ema: "土耳其语女声。由 AI 设计，不属于任何真人。",
  hava_verisi: "天气数据。",
  sayfasi: (ad) => `打开 ${ad} 的页面`,
  lisanslar: "许可",
  kaynakAciklama: "打开 Phoenix 的 GitHub 页面。",
  paketAciklama: (sayi) => `其中的 ${sayi} 个软件包，以及取自其他项目的代码。`,
  paketler: (sayi) => `软件包（${sayi}）`,
  alinan: "取自他处的代码",
  ara: "搜索软件包或许可",
  paketYok: "没有这个名称的软件包。",
  kapat: "关闭",
};
