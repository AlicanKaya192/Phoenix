import type { BelgeMetinleri } from "./tr";

export const zh: BelgeMetinleri = {
  yorum: "你的评论",
  yerTutucu: "这里要改什么？",
  gonder: (ajan) => `发送给 ${ajan}`,
  vazgec: "取消",
  gitmedi: "评论未发送。你写的内容还在。",
  modelSonra: "智能体正在工作：换用的模型从下一轮开始生效。",
  ipucu: "点击某一处，写下要改的内容，只会修改这一处。",
  duzenlemeIpucu: "点击某处可直接改变格式，或写下要改什么。",
  kaydedilmedi: "更改未保存：文档在此期间已变动。下面是现在的内容。",
  bicim: "格式",
  bicimler: { kalin: "粗体", italik: "斜体", baslik: "标题", liste: "列表" },
  baglanti: "链接",
  adres: "链接地址",
  baglantiYap: "添加链接",
  genislik: "面板宽度",
  genislikIpucu: "拖动可调整宽度，双击恢复初始宽度",
};
