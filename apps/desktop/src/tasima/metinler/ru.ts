import type { TasimaMetinleri } from "./tr";

export const ru: TasimaMetinleri = {
  sen: "Вы",
  tamaminiGoster: "Показать всё",
  dahaAz: "Свернуть",
  disaridaKalan: (sayi) => `самые старые сообщения не отправятся: ${sayi}`,
  gelen: (ad) => `Чат, перенесённый из ${ad}`,
  araclar: (ad) => `${ad} · инструменты`,
  eskisiDuruyor: "Прежний чат остался как был; это его перенесённая копия.",
};
