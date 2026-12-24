import type { ResimMetinleri } from "./tr";

export const zh: ResimMetinleri = {
  baslik: "屏幕截图",
  ayar: "在消息中添加屏幕截图",
  aciklama: "输入框会多出一个按钮；你选择的那一个窗口的图像会添加到消息中。",
  uyari:
    "窗口中显示的机密可能会到达代理。你会先看到图像，发送之前任何代理都不会收到，Phoenix 也不会保存。",
  ekle: "添加屏幕截图",
  pencereler: "哪个窗口？",
  bakiliyor: "正在查看窗口…",
  pencereYok: "没有可以截图的已打开窗口。",
  desteklenmiyor: "此系统暂不支持屏幕截图。",
  alinamadi: "无法截取此窗口。请确认它已打开且未最小化。",
  yerelOlmaz: "无法向本地模型发送图像。",
  buyut: "放大显示",
  cikar: "移除",
  onizleme: "代理将收到的图像",
  kapat: "关闭",
  gonderilmedi: "图像已不存在，消息未发送。请移除后重新添加。",
  dolu: "一条消息最多添加 4 张图像。",
  gonderilen: (n) => `${n} 张屏幕截图`,
};
