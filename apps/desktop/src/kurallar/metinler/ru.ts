import type { KuralMetinleri } from "./tr";

const cogul = new Intl.PluralRules("ru");

/** One of the three forms Russian counts with. */
function say(n: number, bir: string, az: string, cok: string): string {
  const tur = cogul.select(n);
  return `${n} ${tur === "one" ? bir : tur === "few" ? az : cok}`;
}

export const ru: KuralMetinleri = {
  kural: "Правило",
  kuralMetni: "Текст правила",
  kuralOrnegi: "Пример: не говори, что готово, пока не запустил тесты.",
  kuralEkle: "Добавить правило",
  kime: "Для кого",
  tumAjanlar: "Все агенты",
  silinmisAjan: "удалённый агент",
  etiket: "Метка",
  etiketOrnegi: "метка",
  etiketAciklama: "Метку видите только вы.",
  vazgec: "Отмена",
  kaydet: "Сохранить",
  duzenle: "Изменить",
  sil: "Удалить",

  kapsamlar: "Область действия правил",
  genel: "Общие правила",
  proje: "Правила проекта",
  projeSec: "Проект",
  genelBos: "Общих правил нет. Добавленное правило получает каждый агент и каждая модель.",
  projeBos: "У этого проекта нет своих правил.",
  projeYok: "Чтобы написать правило проекта, сначала начните чат в этом проекте.",
  not: "Общие правила добавляются в промпт каждого агента и каждой модели. Если правило агента противоречит общему, действует общее.",
  yeniOturumda: "Изменение действует для сеансов, начатых или продолженных после него.",
  onizleme: "Предпросмотр текста, который получает агент",
  onizlemeAjani: "Агент предпросмотра",
  ajansiz: "Без своего агента",
  onizlemeBos: "Этот агент не получает правил.",

  dosyadanAl: "Взять из файла (AGENTS.md, CLAUDE.md)",
  dosyadanBaslik: "Взять правила из файла",
  dosya: "Файл",
  dosyaOrnegi: "Полный путь к файлу",
  oku: "Прочитать",
  bulunan: (n) => `Предпросмотр · найдено: ${say(n, "правило", "правила", "правил")}`,
  secilen: (n) => `выбрано: ${n}`,
  bulunamadi: "В этом файле нет пунктов списка, которые могли бы стать правилом.",
  gizliKarakter: "скрытый символ",
  gizliAciklama: "Строка с невидимым символом приходит невыбранной.",
  kapsam: "Область действия",
  genelOlamaz: "правило из файла не может быть общим",
  yalnizMetin:
    "Берётся только текст. Права, которых требует файл, не применяются; права агентов не меняются.",
  al: (n) => `Взять ${say(n, "правило", "правила", "правил")}`,
};
