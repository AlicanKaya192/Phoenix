import type { YardimMetinleri } from "./tr";

export const zh: YardimMetinleri = {
  buNe: (ad) => `${ad}：这是什么意思`,
  neyiDegistirir: "会改变什么",
  kabukKomutlari: {
    ne: "智能体在终端中运行的命令，例如测试、安装和 git。",
    degisen:
      "“每次询问”会让你确认每条命令。“安全命令不询问”会直接放行只读取的命令。“不询问”只询问看起来具有破坏性的命令；你的禁止规则仍然有效。Codex 不询问的命令不在此范围内。规则检查的是命令的文字；如果命令没有写出文件名却能访问该文件，规则无法发现。",
  },
  dosyaYazma: {
    ne: "智能体创建或更改文件。",
    degisen:
      "“每次询问”会让你确认每次更改。“项目内自由”会直接放行项目中的普通文件；项目之外的文件以及设置和脚本文件仍会询问。",
  },
  codexOnayi: {
    ne: "Codex 在操作之前何时征求你的同意。",
    degisen:
      "它不询问的操作不会经过 Phoenix，你的权限规则在那里不起作用。更宽松的选择从你的下一条消息起生效，更严格的选择会立即停止正在进行的工作。",
  },
  codexYazma: {
    ne: "Codex 可以更改文件的范围。",
    degisen: "选择“只读”时，文件更改会被拒绝。“写入任何位置”还会开放项目之外的位置。",
  },
  sikiModAdi: "严格模式",
  sikiMod: {
    ne: "从手机发起的工作只遵循保存在 Phoenix 中的权限规则。",
    degisen: "智能体自己的允许列表在此不计。无法关闭。",
  },
};
