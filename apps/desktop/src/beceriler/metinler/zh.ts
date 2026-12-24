import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("zh-CN");
const komut = (sayi: number) => `${s(sayi)} 个命令`;
const beceri = (sayi: number) => `${s(sayi)} 个技能`;

export const zh: BeceriMetinleri = {
  kutuphane: "库",
  komutlar: "命令",
  beceriler: "技能",
  gosterilen: "显示的类型",
  komut: "命令",
  beceri: "技能",
  kaynak: "来源",
  kapsam: "范围",
  kullanici: "用户",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "搜索命令和技能",
  araIpucu: "名称、说明或路径",

  tarama: "库扫描",
  saltOkur: "扫描只读取，不会更改任何文件。",
  sonTarama: (zaman) => `上次扫描：${zaman}`,
  yenidenTara: "重新扫描",
  bakiliyor: "正在查看文件夹…",
  projeler: "项目文件夹是在 Phoenix 中有对话的项目。",
  yalnizcaYerel: "命令和技能只来自这台电脑上的文件。没有下载，也没有市场。",
  kisaltildi: "列表已缩短：文件夹中的文件多于 Phoenix 查看的数量。",
  bos: "没有找到命令或技能",
  bosAciklama:
    "Claude Code、Codex 和 Gemini 从各自的文件夹读取它们：.claude/commands、.claude/skills、.codex/skills、.gemini/config/skills，项目中为 .agents/skills。把文件放进去，就会显示在这里。",
  komutYok: "没有命令。",
  beceriYok: "没有技能。",
  sonucYok: (aranan) => `没有与“${aranan}”匹配的内容。`,

  sorun: {
    link: "指向其他位置的链接；Phoenix 不跟随链接。",
    too_large: "太大，无法在这里打开。",
    not_text: "无法作为文本读取。",
    unreadable: "无法读取。你可能没有此文件的权限。",
    gone: "已不在原处。请重新扫描。",
    read_only: "标记为只读，无法更改。",
    unwritable: "无法写入，或无法保留旧内容；文件没有改变。",
  },
  taranamadi: "无法查看文件夹",
  acilamadi: "无法打开文件",
  farkAlinamadi: "无法显示差异",
  kaydedilemedi: "未保存",

  yerelDosya: "仅本地文件",
  metni: (ad) => `${ad} 的文本`,
  farkiGor: "查看差异",
  fark: "保存前的差异",
  farkEksik: (sayi) => `差异中有 ${s(sayi)} 行未显示。`,
  sirVar: (satir) =>
    `第 ${s(satir)} 行有看起来像密钥或密码的内容。智能体会读取这个文件；如果不必放在那里，请在保存前删掉。`,
  kaydet: "保存",
  iptal: "取消",
  kaydedilmedi: "有未保存的更改。",
  birak: "放弃更改",
  duzenlemeyeDon: "继续编辑",
  kaydedildi: "已保存。旧内容保留在这里：",
  degisti: "文件在此期间已在磁盘上更改",
  degistiNeden: "没有保存任何内容；你写的文本还在这里。",
  yeniHaliyleKarsilastir: "与新版本比较",
};
