import type { SesliMetinleri } from "./tr";

export const zh: SesliMetinleri = {
  dinliyor: "正在聆听",
  soyle: "说出你想要的",
  duydu: "听到了",
  gitmedi: "没能提问",
  konusuyor: "正在说出回答",
  sustur: "停止朗读",
  kapat: "关闭",
  tasi: "拖动即可移动",
  yaziyor: "正在书写",
  secenekler: "选项：",
  ayar: {
    grup: "语音对话",
    dinle: "听到“Phoenix”时开始聆听",
    dinleAciklama:
      "麦克风保持开启，只等待“Phoenix”这个词。你说的话在这台电脑上转换成文字，不会保存。许可也可以用语音给出；删除数据的操作只能亲手确认。",
    adaKapali: "灵动岛关闭时无法使用。",
    dinliyor: "正在聆听。可以说“Phoenix, what time is it?”",
    hazirlaniyor: "正在准备…",
    dinlemeDosyasi: (boyut: string) =>
      `需要先下载聆听模型：${boyut}，只需一次，来自 huggingface.co。`,
    sesDosyasi: (boyut: string) =>
      `需要先下载语音模型：${boyut}，只需一次，来自 huggingface.co。下载完成前，回答会显示在屏幕上。`,
    indir: "下载",
    durdur: "停止",
    iniyor: (yuzde: number) => `正在下载：${yuzde}%`,
    indirilemedi: {
      unreachable: "下载失败。请检查网络连接；会从中断处继续。",
      wrong: "收到的文件不是预期的文件，已删除。请重试。",
      not_kept: "文件无法保存。请检查磁盘空间。",
    },
    sagir: {
      no_microphone: "没有找到麦克风。接上后会自动开始聆听。",
      not_allowed: "Windows 不允许使用麦克风：请在“设置”的“隐私和安全性”中的“麦克风”里打开。",
      no_model: "无法读取聆听模型。",
      unsupported: "在这台电脑上还不能使用。",
      gone: "聆听已停止。请关闭后重新打开。",
    },
    dil: "你说的语言",
    diller: { tr: "土耳其语", en: "英语" },
    cevap: "回答",
    cevapAciklama:
      "你用语音提问时，回答以这种方式给出。这样开始的对话会直接保存到 vault，不再询问；如果选了“从不保存”，则不会保存。",
    sormadan: "我说的事直接做，不再询问",
    sormadanAciklama: "打开程序、绘图、写文件不等待许可。删除、发送、下载和安装仍会询问。",
    yollar: { sesli: "语音", yazi: "屏幕文字" },
    ses: "Phoenix 的声音",
    sesAciklama: "声音由 AI 在这台电脑上生成。",
    kadin: (sira: number) => `女声 ${sira}`,
    erkek: (sira: number) => `男声 ${sira}`,
    dene: "试听",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "文字的位置",
    yerAciklama: "一开始在屏幕中央。用鼠标拖到你喜欢的位置，它会留在那里。",
    ortala: "移到中央",
  },
};
