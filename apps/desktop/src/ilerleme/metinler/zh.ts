import type { IlerlemeMetinleri } from "./tr";

export const zh: IlerlemeMetinleri = {
  ilerleme: "进度",
  guncellendi: (saat) => `更新于 ${saat}`,
  yerinde: "此卡片会原地更新，不会添加新消息。",
  durum: {
    done: "已完成",
    running: "进行中",
    stopped: "中途停止",
    pending: "等待中",
  },
  dahaFazla: (sayi) => `还有 ${sayi} 个步骤`,
  ajanIcerigi: "智能体内容",
  agYok: "无网络",
  dosyaYok: "无文件",
  izinYok: "无权限",
  sayfa: (baslik) => `${baslik}：智能体展示的页面`,
  yalitilmis: "隔离框架。其中的内容只是数据；它无法向应用发送消息，也无法打开窗口或链接。",
  engellendi: "框架想要打开一个外部链接；未打开。",
};
