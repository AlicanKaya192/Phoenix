import type { SesMetinleri } from "./tr";

export const zh: SesMetinleri = {
  grup: "通知声音",
  durum: { acik: "已开启", kapali: "已关闭" },
  aciklama: "声音关闭时，任何事件都不会发出声音。",
  secenekler: "声音选项",
  olaylar: { onay: "等待许可", bitti: "完成", hata: "错误", mesaj: "智能体之间的消息" },
  sesler: { "kisa-can": "短铃声", yumusak: "柔和", "iki-vurus": "两声敲击", yok: "无" },
  dinle: (olay) => `试听：${olay}`,
  ozelZil: "自己的声音",
  ozelZilAciklama: "只能是你在这台电脑上选择的声音文件。不接受网址和下载。",
  dosyaSec: "选择文件",
  duzey: "音量",
  sorunlar: {
    missing: "你选择的文件已不在原处。",
    unreadable: "文件已损坏或无法读取。",
    too_large: "文件太大；最多 2 MB。",
    unsupported: "只能播放 WAV 和 MP3 文件。",
    failed: "Phoenix 无法访问该文件。",
  },
  hazirDonuldu: "改为播放内置声音。",
};
