import type { SecimMetinleri } from "./tr";

export const ru: SecimMetinleri = {
  menu: "Агент и модель",
  hazir: "готов",
  denenmemis: "готов · версия не проверена",
  giris: "нужен вход",
  kuruluDegil: "не установлен",
  surumEski: "версия не поддерживается",
  model: (n) => `моделей: ${n}`,
  varsayilan: "по умолчанию",
  varsayilanModel: "Модель по умолчанию",
  kendisiSecer: (cli) => `${cli} выбирает сам`,
  cipVarsayilan: (ajan) => `${ajan} · модель по умолчанию`,
  yenile: "Обновить список",
  yukleniyor: (cli) => `${cli} передаёт список моделей`,
  listeYok: "списка нет",
  alinamadi: "Не удалось получить список моделей",
  alinamadiAciklama: (cli) => `${cli} не передал список. Можно начать с модели по умолчанию.`,
  gez: "переход",
  sutun: "агент / модель",
  sec: "выбрать",
  kapat: "закрыть",
};
