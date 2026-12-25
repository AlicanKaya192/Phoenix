import type { KolMetinleri } from "./tr";

export const zh: KolMetinleri = {
  ac: "打开分支任务",
  kapat: "关闭分支任务",
  durdur: "停止分支任务",
  gorev: "对话交给它的工作",
  cevapGeldi: (b) => `“${b}”已回复`,
  surenler: (n) => `${n} 个分支任务进行中`,
  hepsi: "此对话的分支任务",
  panel: (b) => `分支任务：${b}`,
  yaz: "写给这个分支任务",
  gonder: "发送",
  gitmedi: "消息没有送达分支任务。请重试。",
  arac: { basladi: "启动了分支任务", bakti: "查看了分支任务" },
  haller: {
    calisiyor: "工作中",
    onay: "等待许可",
    sira: "排队中",
    askida: "已暂停",
    bitti: "已完成",
    hata: "出错",
    durduruldu: "已停止",
  },
};
