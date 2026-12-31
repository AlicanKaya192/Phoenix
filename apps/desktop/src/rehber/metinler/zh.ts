import type { RehberMetinleri } from "./tr";

export const zh: RehberMetinleri = {
  baslik: "认识 Phoenix",
  bolumler: "章节",
  kapat: "关闭介绍",
  geri: "上一步",
  ileri: "下一步",
  basla: "开始使用",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "你的智能体",
    baslik: "使用你自己的账户",
    metin:
      "Phoenix 把你电脑上的 Claude、Codex 和 Gemini 集中到一个窗口。你用自己的订阅登录，Phoenix 看不到你的密码。只需连接其中一个就能开始。你还可以从菜单导入 Claude Code、Codex、Antigravity 和 ChatGPT 里以前的对话，在这里继续。",
    dugme: "打开账户",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet}和${kod}`,
    baslik: (sohbet, kod) => `提问用${sohbet}，做项目用${kod}`,
    metin: (sohbet, kod) =>
      `左上角的两个图标用来切换。在${sohbet}一侧，你可以提问，让它准备文字和文件。在${kod}一侧，你选择一个文件夹，智能体就处理其中的文件。如果你的电脑上有 Blender、Unity 或 Unreal Engine，智能体也能在这些程序里工作。`,
    sohbetOrnekleri: ["把这段文字改简单些", "做一张每月预算表"],
    kodOrnekleri: ["找出测试失败的原因并修复", "重新设计登录页面"],
  },
  izin: {
    ad: "权限",
    baslik: "重要操作前会先问你",
    metin:
      "智能体想运行命令时，会出现这样的卡片。你可以只允许一次，让它对同样的事不再询问，或者拒绝。会删除数据的命令每次都会询问。",
    dugme: "选择询问哪些操作",
  },
  ada: {
    ad: "岛",
    baslik: "Phoenix 在后台时也能看到进度",
    metin:
      "岛是屏幕上边缘的小窗口。智能体工作时，它会显示当前步骤。把指针移上去可以看到各个步骤；需要权限时，直接在那里回答。",
    dugme: "设置岛",
    is: "准备作业",
    adimlar: ["阅读作业", "收集资料", "写出答案", "保存文件"],
  },
  sesli: {
    ad: "语音",
    baslik: "先说“Phoenix”，再说你要什么",
    metin:
      "麦克风只等待这个名字，所以每次都请以“Phoenix”开头。岛打开就表示听到了你。下方会显示你正在和哪个模型说话。它工作时也可以这样插话。语音文件只需在设置中下载一次。土耳其语和英语直接可用，其他八种语言在设置里选择；中文语音需要单独下载。你的声音在这台电脑上转成文字，不会保留。",
    tusAciklama: "在任何程序中开关麦克风。可以现在选，也可以以后在设置中选。",
    dugme: "开启语音",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "打开并使用程序" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "简短地告诉你" },
      { soz: "Phoenix, switch to Opus", ne: "切换模型" },
      { soz: "Phoenix, have Claude write a game", ne: "把工作交给另一个智能体" },
      { soz: "Phoenix, step back", ne: "从屏幕上退下" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "笔记和对话都在你自己的文件夹里",
    metin:
      "Vault 就是你电脑上的普通文件夹，在设置里开启。如果你用 Obsidian，可以连接自己的 vault，或把笔记复制过来。开始新对话时，会问你是否保存到那里。只有你允许，智能体才会读取你的笔记。",
    dugme: "设置 vault",
    klasorler: ["对话", "决定", "想法", "项目"],
    not: "周末计划",
    satirlar: ["周六早上出发。", "酒店有两个选择："],
    bag: "酒店对比",
  },
  harita: {
    ad: "Vault 地图",
    baslik: "所有笔记围绕着大脑",
    metin:
      "打开 vault 时，首先看到的就是这张地图。最近更改的笔记靠近大脑，较早的在外侧；每个扇形是一个文件夹。点击名称即可打开那篇笔记。你也可以切换到分组和平面视图。",
  },
  telefon: {
    ad: "手机",
    baslik: "离开桌子后用手机继续",
    metin:
      "在安卓手机上安装 Phoenix 应用，并与这台电脑配对。你可以阅读对话、给智能体写消息、回应它的请求。为此电脑需要开着，并与手机在同一网络。",
    dugme: "添加手机",
    sohbetler: ["每月预算表", "登录页面", "周末计划"],
  },
  kisayollar: {
    ad: "快捷键",
    baslik: "最常用的按键",
    metin: "都可以在设置里更改。这份介绍一直在左上角的菜单里，随时可以再打开。",
    dugme: "全部快捷键",
    yeni: "新对话",
    ara: "搜索对话",
    palet: "按名称查找命令",
    ayarlar: "设置",
  },
};
