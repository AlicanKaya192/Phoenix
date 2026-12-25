import type { PlanMetinleri } from "./tr";

const KURAL = new Intl.PluralRules("ru");

function adimlar(sayi: number): string {
  const ad = { one: "шаг", few: "шага" }[KURAL.select(sayi) as string] ?? "шагов";
  return `${sayi} ${ad}`;
}

export const ru: PlanMetinleri = {
  oncePlan: "Сначала запрашивать план",
  planIsteme: "Больше не запрашивать план",
  bekliyor: "План · ждёт одобрения",
  degisti: "План изменился, нужно новое одобрение",
  onaylandi: "План одобрен",
  reddedildi: "План отклонён",
  onaylanmadi: "План не одобрен",
  geriCekildi: "План больше не действует",
  adimSayisi: adimlar,
  oncekiGecersiz: "Прежнее одобрение больше не действует.",
  degistirilemedi: "Не удалось изменить запрос плана; всё осталось как было.",
  reddet: "Отклонить",
  onayla: "Одобрить",
  yenidenOnayla: "Одобрить снова",
  ozetKaydedilir: "При одобрении сохраняется сводка плана.",
  adimdanSonrasi: (no) => `До нового одобрения шаг ${no} и следующие не выполняются.`,
  kabuk:
    "Одобрение разрешает запись только в файлы, указанные в шагах. Команды оболочки нельзя привязать к шагу: если нет твоего правила разрешений, о каждой команде, которая не только читает, тебя спросят даже при самых мягких настройках.",
  dosyaYazmaz: "не пишет в файлы",
  klasorunTamami: "вся папка",
  onaylananOzet: (saat) => `Одобренная сводка · ${saat}`,
  isaret: { added: "добавлен", removed: "убран", finished: "готов" },
  onayAyraci: (sayi) => `План одобрен · ${adimlar(sayi)} · сводка сохранена`,
  adim: (no) => `Шаг ${no}`,
  adimBitti: (no) => `Шаг ${no} готов`,
  onaysiz: "не одобрено, не выполнено",
  ac: "Открыть",
  kapat: "Закрыть план",
  acik: "Открыт справа",
  belge: {
    baslik: "План",
    adimlar: "Шаги",
    cikarilan: "Убранные шаги",
    no: "№",
    adim: "Шаг",
    dosyalar: "Файлы",
    durum: "Состояние",
  },
  ipucu: {
    isteniyor: (proje) => `${proje} · сначала нужен план · неодобренные шаги не выполняются`,
    izliyor: (proje) =>
      `${proje} · действует план основного сеанса · неодобренные шаги не выполняются`,
    bekliyor: (proje) => `${proje} · план ждёт одобрения · неодобренные шаги не выполняются`,
    yeniden: (proje) => `${proje} · план ждёт нового одобрения · неодобренные шаги не выполняются`,
  },
};
