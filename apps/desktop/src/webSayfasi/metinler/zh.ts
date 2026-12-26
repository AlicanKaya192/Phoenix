import type { WebSayfasiMetinleri } from "./tr";

export const zh: WebSayfasiMetinleri = {
  baslik: "在浏览器中打开 Phoenix",
  ayar: "允许浏览器标签页",
  aciklama: "你可以在这台电脑的浏览器标签页中使用 Phoenix。Phoenix 本身需要保持打开。",
  adres: "新标签页",
  adresAciklama: (adres) => `在 ${adres} 打开。只能通过这个按钮进入。`,
  portYok: "没有找到空闲端口。请关闭后重新打开。",
  ac: "在浏览器中打开",
  karar: "标签页可以授予权限和更改设置",
  kararAciklama:
    "关闭时，权限卡片和设置只能在 Phoenix 窗口中处理。打开后，任何坐在标签页前的人都能以你的名义授予权限。",
  sekmeler: (sayi) => `已允许 ${sayi} 个标签页`,
  sekmelerAciklama: "被移出的标签页会关闭其对话；要回来需要重新打开。",
  cikar: "全部移出",
  uyari: {
    baslik: "允许浏览器标签页",
    ne: "你打开的标签页会读取你的对话、写消息并开始新对话。",
    risk: "只要标签页开着，任何坐到电脑前的人都能看到你的对话。",
    koruma: "保护",
    korumalar: [
      "仅限 127.0.0.1；网络中的其他设备无法连接",
      "标签页通过只能用一次、一分钟内有效的地址进入",
      "其他网页和程序无法进入",
      "除非你另外打开，否则权限和设置只留在 Phoenix 窗口中",
    ],
    vazgec: "取消",
    ac: "打开",
    kapat: "关闭",
  },
  okunamadi: "无法读取浏览器设置",
  degismedi: "浏览器设置没有更改",
  acilamadi: "无法打开标签页",
  sorun: {
    locked_by_policy: "这台电脑的策略文件不允许。",
    not_open: "页面目前是关闭的。请关闭后重新打开。",
    no_files: "找不到页面文件。请重新启动 Phoenix。",
  },
  politika: "策略关闭了浏览器标签页。",
  denetimKarar: "标签页可以授予权限",
  sekme: {
    penceredeCevapla: "请在 Phoenix 窗口中回答",
    pencerede: "这需要在 Phoenix 窗口中完成。",
    yetki: (yol) =>
      `此标签页可以读写对话。要在这里也使用权限和设置，请在 Phoenix 窗口的“${yol}”中允许。`,
    kabuk: "需要在电脑上打开窗口的操作在浏览器中不可用。",
    kapat: "关闭",
    disarida: "此标签页未获准进入",
    disaridaAciklama: (yol) =>
      `在 Phoenix 窗口中进入“${yol}”，点击“在浏览器中打开”。地址只能用一次；刷新标签页不会失去访问。`,
    kopuk: "无法连接到 Phoenix",
    kopukAciklama:
      "Phoenix 可能已关闭，或浏览器访问已停用。请打开 Phoenix，再从那里重新打开此标签页。",
  },
};
