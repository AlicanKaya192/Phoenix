import type { CodexIzinMetinleri } from "./tr";

export const zh: CodexIzinMetinleri = {
  grupNotu: "Codex 不询问的操作，Phoenix 无法检查",
  neZamanSorsun: "Codex 何时询问",
  nereyeYazabilsin: "Codex 可以写入哪里",
  onay: {
    every_action: { ad: "每次操作都询问", aciklama: "运行命令或更改文件之前先询问你。" },
    when_needed: { ad: "需要时询问", aciklama: "由 Codex 决定何时询问；有些操作不会询问。" },
    never: { ad: "从不询问", aciklama: "任何操作都不会询问你，Phoenix 也无法检查。" },
  },
  yazma: {
    read_only: { ad: "只读", aciklama: "可以读取文件，但不能更改任何文件。" },
    project_folder: { ad: "写入项目文件夹", aciklama: "只更改所选项目文件夹中的内容。" },
    everywhere: { ad: "写入任何位置", aciklama: "可以更改你在这台电脑上能访问的任何文件夹。" },
  },
  varsayilan: "默认",
  varsayilanaDon: "恢复默认",
  kabukNotu: (secenek) => `Codex 除外：下方已选择“${secenek}”。`,
  uyariSatiri: "放宽提醒",
  uyariSatiriAciklama: (secenek) => `已对“${secenek}”关闭。重新开启后，切换到此选项时会再次显示。`,
  uyariyiAc: "重新开启提醒",
  gevsetme: {
    when_needed: {
      baslik: "让 Codex 少询问一些？",
      ne: "使用此设置时，由 Codex 自行决定哪些操作需要询问你。",
      risk: "在 Phoenix 的测试中，使用此设置时有些命令和文件更改没有经过批准卡片就执行了。Phoenix 无法检查未询问的操作：你的禁止规则和破坏性命令提醒也不会生效。",
    },
    never: {
      baslik: "让 Codex 从不询问？",
      ne: "Codex 会直接运行命令和更改文件，不询问你。",
      risk: "任何操作都不会出现在批准卡片上，Phoenix 也无法检查：你的禁止规则和破坏性命令提醒也不会生效。错误的命令只有在运行之后你才会看到。",
    },
    everywhere: {
      baslik: "允许 Codex 写入任何位置？",
      ne: "Codex 也可以更改项目文件夹之外的文件。",
      risk: "这包括你的文档、设置文件和其他项目。项目之外的更改无法通过该项目的 Git 历史撤销。",
    },
  },
  degismeyenler: "不变的部分",
  sorulanOnaydanGecer: "Codex 询问的每个操作仍需经过你的批准",
  yazmaYeriDegismez: "Codex 可以写入的位置不变",
  komutlarGorunur: "运行过的命令仍会显示在对话中",
  sormaZamaniDegismez: "Codex 何时询问不变",
  geriDonebilirsin: (secenek) => `你可以随时恢复默认：“${secenek}”`,
  birDahaGosterme: "不再显示此提醒",
  birDahaGostermeAciklama: "仅针对此选项。你可以在安全页面重新开启。",
  iptal: "取消",
  yineDeDegistir: "仍然更改",
  kapat: "关闭",
};
