import type { KurulumMetinleri } from "./tr";

export const zh: KurulumMetinleri = {
  ekleme: "不添加",
  eklendi: "已添加",
  eklenmedi: "未添加",
  ajan: {
    baslik: (ad) => `智能体建议：${ad}`,
    model: "模型",
    yetkiler: "权限",
    sec: "在这里选择模型和权限；之后也可以在“设置 › 智能体”中更改。",
    nerede: "它在“设置 › 智能体”中，你可以在那里修改或删除。",
    roluAc: "查看完整介绍",
    roluKapat: "收起介绍",
    ekle: "添加",
    eklenemedi: "智能体未添加",
    adAlinmis: "你已经有同名的智能体。",
  },
  kaynak: {
    baslik: "GitHub 上的技能",
    sor: "智能体想查看此地址中的技能。在你点击“查看”之前，Phoenix 不会连接。",
    bak: "查看",
    bakma: "不查看",
    yenidenBak: "重新查看",
    bakiliyor: "Phoenix 正在查看此地址中的技能…",
    uyari: "这些由他人编写，没有人检查过。智能体会遵循你添加的技能文本，请先阅读。",
    yok: "此地址中没有技能。",
    ulasilamadi: "无法访问该地址。仓库必须是公开的，也请检查你的网络连接。",
    zatenVar: "已存在",
    gosterilemiyor: "部分文本未按原样显示：可能是被遮盖的示例密码或不可见字符。你仍然可以添加。",
    disarida: (n) =>
      `还有 ${n.toLocaleString("zh")} 个技能未在此显示。请让智能体给出它们所在的文件夹。`,
    secilenleriEkle: "添加所选",
    eklenenler: (adlar) => `已添加：${adlar}。对之后开始的对话生效。`,
    eklenemedi: "有些未添加",
    yapilamadi: "操作未成功",
  },
};
