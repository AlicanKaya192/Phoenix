import type { AktarmaMetinleri } from "./tr";

export const zh: AktarmaMetinleri = {
  baslik: "从其他应用导入对话",
  nereden: "来源",
  dosyadan: "ChatGPT 和 claude.ai",
  ara: "按标题或项目搜索",
  sohbet: (n) => `${n} 个对话`,
  mesaj: (n) => `${n} 条消息`,
  adsiz: "无标题对话",
  projesiz: "无项目",
  projeninHepsi: (ad) => `${ad}：全部对话`,
  hepsi: "全部",
  burada: "已在 Phoenix 中",
  okunuyor: "正在读取对话…",
  yok: (ad) => `这台电脑上没有可导入的 ${ad} 对话。`,
  dosyaAnlat:
    "这些对话保存在你的账户里，不在电脑上。请先导出数据（ChatGPT：设置中的“数据管理”；claude.ai：设置中的“隐私”），解压邮件里收到的 ZIP 文件，然后选择该文件夹。",
  klasorSec: "选择文件夹",
  baskaKlasor: "选择其他文件夹",
  dosyaSorunu: {
    no_chats: "这个文件夹里没有找到对话。里面应该有 conversations.json 文件。",
    too_large: "文件太大，无法读取。",
    unreadable: "无法读取文件夹。",
  },
  nasilSurer: {
    claude: "对话会被复制，原对话保留在原处。你发消息后，Claude 会从停下的地方继续。",
    codex: "对话会被复制，原对话保留在原处。你发消息后，Codex 会从停下的地方继续。",
    gemini: "对话会被复制，原对话保留在原处。你发消息后，Gemini 会收到对话内容并从那里继续。",
    dosya:
      "ChatGPT 的对话由 Codex 继续，claude.ai 的对话由 Claude 继续。你发消息后，智能体会收到对话内容。",
  },
  secili: (n) => `已选择 ${n} 个`,
  vazgec: "取消",
  aktar: "导入",
  aktariliyor: "正在导入…",
  eksik: (n) => `有 ${n} 个对话无法读取，其余已导入。`,
  olmadi: "导入失败，请重试。",
  aktarildi: (ad) => `此对话由 ${ad} 导入`,
  asliDuruyor: "原对话仍在原处，没有改变。",
  kapat: "关闭",
};
