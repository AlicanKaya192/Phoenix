import type { DikteMetinleri } from "./tr";

export const zh: DikteMetinleri = {
  sesleYaz: "语音输入",
  dil: "听写语言",
  dilAciklama: "你对消息框里的麦克风说话时使用的语言。",
  aciliyor: "正在打开麦克风…",
  ilkYazi: "正在聆听。最初的文字可能需要几秒钟，请继续说。",
  dinliyor: "正在聆听。每次停顿时写下文字；按 Esc 或麦克风结束。",
  bitiyor: "正在写下最后几句话…",
  dosyaYok: (boyut) =>
    `要使用语音输入，需要先下载聆听模型：${boyut}，只需一次，来自 huggingface.co。你的声音在这台电脑上转换成文字，不会保存。`,
  sorun: {
    no_microphone: "没有找到麦克风。请接上后重试。",
    gone: "聆听意外停止。已写下的文字还在，可以重新开始。",
    baslamadi: "无法开始聆听。请重试。",
  },
};
