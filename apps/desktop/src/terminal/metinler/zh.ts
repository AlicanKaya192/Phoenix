import type { TerminalMetinleri } from "./tr";

export const zh: TerminalMetinleri = {
  terminal: "终端",
  yeni: "新建终端",
  sekmeyiKapat: (ad) => `关闭终端 ${ad}`,
  kapat: "关闭终端",
  yukseklik: "终端高度",
  gormez: "智能体看不到此终端，也不能在其中输入",
  uzaktanAcilmaz:
    "只能在此窗口中使用，不能从手机或其他电脑打开。Phoenix 不会把自己的密钥交给终端。",
  aciliyor: "正在打开终端…",
  acilamadi: "无法打开终端。",
  secili: (satir) => `已选择 ${satir} 行`,
  maskelenir: "看起来像机密的内容会先被遮盖。",
  sohbetYok: "请先打开一个可以输入的对话。",
  cokUzun: "选择的内容太长，请少选一些。",
  dolu: "消息已放不下更多引用，请先移除一条。",
  vazgec: "取消",
  mesajaEkle: "添加到消息",
  eklendi: (gizlenen) =>
    gizlenen === 0 ? "已添加到你的消息。" : `已添加到你的消息。遮盖了 ${gizlenen} 个疑似机密的值。`,
  eklenemedi: "无法添加到消息。",
  kapatilsinMi: "要关闭终端吗？",
  calisiyor: "其中仍有程序在运行：",
  durdur: "停止程序并关闭",
  gizle: "隐藏面板，让程序继续运行",
  uygula: "应用",
};
