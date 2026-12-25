import type { AdaSorMetinleri } from "./tr";

export const zh: AdaSorMetinleri = {
  yerTutucu: "问 Phoenix",
  devam: "继续",
  gonder: "提问",
  kapat: "关闭（Esc）",
  yeni: "新问题",
  secim: (secili) => `AI 与模型：${secili}`,
  yer: (secili) => `工作位置：${secili}`,
  yerler: "工作位置",
  projesiz: "无项目",
  projeGerek: (ajan) =>
    `${ajan} 无法在没有项目时工作：没有办法把它限制在一个文件夹里。请在 Phoenix 中打开项目，或选择其他 AI。`,
  kaydedilir: "记录到 vault",
  kaydedilmez: "不记录到 vault",
  baslamadi: "无法启动会话。请在 Phoenix 中查看该 AI 是否就绪。",
  gitmedi: "消息未发送。请重试，或在会话中打开。",
  bilgisayarAcik: "可以使用电脑",
  bilgisayarKapali: "不能使用电脑",
  bilgisayarOlmadi: "无法更改。原因请在 Phoenix 的“设置”中的安全部分查看。",
  ayar: {
    ad: "在岛形窗口提问",
    aciklama:
      "在任何程序中，短按这些键可以打字提问，按住则可以说话提问；松开即发送，回答显示在岛形窗口上。只有按住时麦克风才会打开。会话保留在 Phoenix 中，不会发送你的屏幕。",
    baskasinda: "其他程序正在使用这些键，请另选。",
    yok: "暂不支持此系统。",
    adaKapali: "岛形窗口关闭时无法使用。",
    tuslar: {
      kapali: "关闭",
      ctrl_shift: "Ctrl + Shift + 空格",
      alt: "Alt + 空格",
      ctrl_alt: "Ctrl + Alt + 空格",
    },
  },
};
