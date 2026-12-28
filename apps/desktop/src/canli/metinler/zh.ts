import type { CanliMetinleri } from "./tr";

export const zh: CanliMetinleri = {
  ad: "实时代码和结果",
  kod: "代码",
  sonuc: "结果",
  gizle: "隐藏",
  onceki: "上一个",
  sonraki: "下一个",
  kodYok: "智能体写文件时，代码会显示在这里。",
  sonucYok: "智能体运行命令后，结果会显示在这里。模型训练的数值会画成曲线。",
  calisiyor: "运行中…",
  ciktiYok: "已结束，没有输出。",
  olcum: (ad, sayi) => `${ad}，${sayi} 个值`,
};
