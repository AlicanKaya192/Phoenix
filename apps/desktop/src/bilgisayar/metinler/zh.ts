import type { BilgisayarMetinleri } from "./tr";

export const zh: BilgisayarMetinleri = {
  baslik: "使用电脑",
  ayar: "让智能体在其他程序中工作",
  aciklama:
    "Claude、Codex 和 Gemini 可以看到你允许的程序窗口，并在其中点击和输入。对之后新建的对话生效。",
  kipler: { off: "关闭", ask_every_action: "每次操作都询问", ask_risky_only: "仅在有风险时询问" },
  sinirlar: [
    "每个对话都会单独询问要进入哪个程序。",
    "Phoenix、终端、系统设置和密码管理器永远不能打开。",
    "智能体不能在密码框中输入，也看不到其中的内容：截图中会被遮住。Phoenix 根据程序提供的信息识别密码框。",
    "看起来会发送、删除或购买的按钮总会先询问。Phoenix 只能通过程序给出的名称识别按钮；名称有误导时无法察觉。",
    "窗口画面会发送给智能体的模型；智能体的程序可能会把它保存在自己的记录中。",
    "无论你在哪个程序中，按 Ctrl+Alt+Esc 都会立即全部关闭。",
  ],
  acik: (ajan) => `${ajan} 可以在其他程序中工作`,
  gosterir: (ajan) => `${ajan} 可以在屏幕上指给你看，但不能操作`,
  kapat: "停止",
  kart: {
    guide: (ajan, uygulama) => `${ajan} 想在 ${uygulama} 中为你指路`,
    open: (ajan, uygulama) => `${ajan} 想使用 ${uygulama}`,
    click: (ajan, uygulama) => `${ajan} 想在 ${uygulama} 中点击`,
    type: (ajan, uygulama) => `${ajan} 想在 ${uygulama} 中输入`,
    press: (ajan, uygulama) => `${ajan} 想在 ${uygulama} 中按键`,
  },
  riskli: "可能有风险",
  rehberNotu: "如果同意，这个对话会看到该窗口，并在你的屏幕上显示标记。它不能点击，也不能输入。",
  acmaNotu: "如果同意，这个对话会看到该程序窗口及其中显示的所有内容。你可以随时停止。",
  yazilacak: "将要输入的内容",
  programinAdi: "程序给出的名称：",
  adYok: "程序没有给出此处的名称。",
  adimlar: {
    guide: "请求为你指路",
    point: "指出了位置",
    apps: "查看了程序",
    open: "请求了程序",
    look: "查看了窗口",
    click: "点击了",
    type: "输入了文字",
    press: "按了键",
    scroll: "滚动了",
  },
};
