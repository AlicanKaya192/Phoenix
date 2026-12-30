import type { SeslenmeMetinleri } from "./tr";

export const ru: SeslenmeMetinleri = {
  kime: "К кому обратиться",
  onaGider: "Получит последний ответ и ваш текст",
  onunlaBaslar: "Чат начнётся с ним",
  hazirDegil: (ad: string) =>
    `${ad} сейчас недоступен. Подключить его можно в разделе «Настройки › Аккаунты и модели».`,
  turSuruyor: "Дождитесь конца этого хода, чтобы обратиться к другому агенту.",
  eklerGitmez: "Изображения и файлы другому агенту не передаются. Уберите их и отправьте снова.",
};
