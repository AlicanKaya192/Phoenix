import type { FarkMetinleri } from "./tr";

export const ru: FarkMetinleri = {
  degisiklikler: "Изменения",
  sohbeteDon: "Вернуться в чат",
  farkiAc: "Открыть различия",
  toplam: (dosya, satir) => `Файлов: ${dosya} · ${satir}`,
  tur: { added: "новый", modified: "изменён", removed: "удалён", renamed: "перемещён" },
  okunuyor: "Читаем изменения…",
  depoYok: "Эта папка не репозиторий git, поэтому изменения показать нельзя.",
  okunamadi: "Не удалось прочитать изменения. Установлен ли git и на месте ли папка?",
  degisiklikYok: "С последнего коммита файлы не менялись.",
  gizli: "В этом файле могут быть ключи или пароли; содержимое не показывается.",
  ikili: "Двоичный файл; строк в нём нет.",
  satirYok: "Содержимое не изменилось.",
  kisaltildi: "Различий очень много; часть не показана.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `Комментарий к удалённой строке ${no}` : `Комментарий к строке ${no}`,
  satiraYaz: "Комментарий к этой строке",
  vazgec: "Отмена",
  ekle: "Добавить комментарий",
  sen: "Вы",
  duzenle: "Изменить",
  sil: "Удалить",
  yorumSayisi: (sayi) => (sayi === 0 ? "Комментариев нет" : `Комментариев: ${sayi}`),
  yalnizcaYorumlar: "Агент получит только ваши комментарии; сами различия остаются данными.",
  gonder: (ajan) => `Отправить комментарии: ${ajan}`,
  gonderilemedi: "Не удалось отправить комментарии; они остались здесь.",
  mesajBasligi: "Комментарий пользователя (к изменённым строкам):",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, удалённая строка ${no}:` : `${dosya}, строка ${no}:`,
};
