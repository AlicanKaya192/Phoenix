import type { ProjesizMetinleri } from "./tr";

export const zh: ProjesizMetinleri = {
  projesiz: "无项目",
  projesizOturum: "无项目会话",
  geciciKlasor: "临时文件夹",
  aciklama: "用于不需要项目的工作；智能体在一个空的临时文件夹中开始。",
  basla: "不选项目直接开始",
  yer: "会话位置",
  yeniSohbet: "新聊天",
  acilis: "想聊点什么？",
  acilisNotu:
    "代理只会处理此聊天临时文件夹中的文件。命令可能影响到文件夹之外，因此每条命令都会先问你。",
  hazirlaniyor: "正在准备临时文件夹…",
  hazirlanamadi: "无法创建临时文件夹。",
  yenidenDene: "重试",
  sinir: "智能体的文件工具只在这个临时文件夹中读写。",
  kabuk: "Shell 命令可以越出这个文件夹；Phoenix 无法阻止，因此每条命令都会问你。",
  silinmez: "Phoenix 不会删除这个文件夹。",
  disariOkur: (ajan) =>
    `${ajan} 只会修改此聊天临时文件夹中的文件；你电脑上的其他文件，它无需询问即可读取。`,
  ajanOlmaz: (ajan) => `无项目会话不能使用 ${ajan}：无法把插件的代理限制在这个文件夹内。`,
  dosyaEkle: "添加文件",
  kopyalandi: (adlar) => `已复制到会话文件夹：${adlar}`,
  sirDosyasi: (ad) => `未复制 ${ad}：这类文件名通常存放密钥或密码。`,
  kopyalanamadi: (ad) => `无法复制 ${ad}。`,
  eklenemedi: "无法添加文件。",
  okumaEngellendi: "已阻止读取：在临时文件夹之外",
  yazmaEngellendi: "已阻止写入：在临时文件夹之外",
  engelAciklama:
    "无项目会话只能使用其临时文件夹中的文件。你可以把文件添加到会话，或在项目中打开新会话。",
  onerilenler: "建议的会话",
  yerelGecmis: "来自本地历史",
  neden: {
    message_waiting: "你的消息没有送达智能体",
    unfinished: "这一轮中途停下了",
    failed: "上一轮以错误结束",
  },
  surdur: "继续",
  surdurAdi: (baslik) => `继续：${baslik}`,
  yalnizYerel: "建议只来自这台电脑上的会话历史；不会发送到任何地方。",
};
