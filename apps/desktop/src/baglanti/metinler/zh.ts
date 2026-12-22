import type { BaglantiMetinleri } from "./tr";

export const zh: BaglantiMetinleri = {
  ilkBaslik: "连接一个智能体即可开始",
  baslik: "连接智能体",
  kopukBaslik: "当前没有已连接的智能体",
  kopukAciklama: "你的会话都还在。连接智能体后，可从上次停下的地方继续。",
  hazir: "就绪",
  girisGerekli: "需要登录",
  kuruluDegil: "未安装",
  desteklenmiyor: "版本不受支持",
  denenmemis: "版本未经测试",
  pathteYok: "PATH 中没有",
  girisYapildi: "已登录",
  hazirMetni: "已连接。用量会随第一条回复显示在侧边栏。",
  girisMetni: (urun) => `请在 ${urun} 自己的界面中登录。完成后卡片会自动更新。`,
  yokMetni: "在这台电脑上未找到。Phoenix 不会自行安装，只会在浏览器中打开安装页面。",
  eskiMetni: (kurulu, enAz) => `已安装 ${kurulu}，至少需要 ${enAz}。更新 CLI 之前不会启动会话。`,
  yeniMetni: (denenen) =>
    `测试过的最新版本是 ${denenen}。可以连接；如果出现无法识别的权限请求，会话将停止。`,
  basla: (ad) => `用 ${ad} 开始`,
  nasilGuncellerim: "如何更新",
  uyariylaBaglan: "知晓警告并连接",
  yerTutucu: "请先连接智能体再输入",
  ipucu: (proje) => `${proje} · 权限：每次询问`,
  ajanBagliDegil: "未连接智能体",
  hazirYok: "0 个就绪",
  bagliAjanYok: "没有已连接的智能体",
};
