import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("ru");
const kural = new Intl.PluralRules("ru");

/** "1 команда", "3 команды", "5 команд". */
function adet(sayi: number, bir: string, birkac: string, cok: string): string {
  const bicim = kural.select(sayi);
  return `${s(sayi)} ${bicim === "one" ? bir : bicim === "few" ? birkac : cok}`;
}

const komut = (sayi: number) => adet(sayi, "команда", "команды", "команд");
const beceri = (sayi: number) => adet(sayi, "навык", "навыка", "навыков");

export const ru: BeceriMetinleri = {
  kutuphane: "Библиотека",
  komutlar: "Команды",
  beceriler: "Навыки",
  gosterilen: "Что показано",
  komut: "Команда",
  beceri: "Навык",
  kaynak: "Источник",
  kapsam: "Область",
  kullanici: "Пользователь",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Поиск команд и навыков",
  araIpucu: "Имя, описание или путь",

  tarama: "Просмотр библиотеки",
  saltOkur: "Просмотр только читает и не меняет ни одного файла.",
  sonTarama: (zaman) => `Последний просмотр: ${zaman}`,
  yenidenTara: "Просмотреть снова",
  bakiliyor: "Просматриваю папки…",
  projeler: "Папки проектов — это проекты, по которым в Phoenix есть чат.",
  yalnizcaYerel:
    "Команды и навыки берутся только из файлов на этом компьютере. Загрузки из сети и магазина нет.",
  kisaltildi: "Список сокращён: в папках больше файлов, чем просматривает Phoenix.",
  bos: "Команд и навыков не найдено",
  bosAciklama:
    "Claude Code, Codex и Gemini читают их из своих папок: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills, а в проекте .agents/skills. Положи туда файл, и он появится здесь.",
  komutYok: "Команд нет.",
  beceriYok: "Навыков нет.",
  sonucYok: (aranan) => `По запросу «${aranan}» ничего нет.`,

  sorun: {
    link: "Ссылка в другое место; Phoenix не переходит по ссылкам.",
    too_large: "Слишком большой, чтобы открыть здесь.",
    not_text: "Не читается как текст.",
    unreadable: "Не читается. Возможно, у тебя нет прав на этот файл.",
    gone: "Его больше нет на месте. Просмотри папки снова.",
    read_only: "Помечен как доступный только для чтения; изменить нельзя.",
    unwritable: "Не удалось записать файл или сохранить прежний текст; файл не изменился.",
  },
  taranamadi: "Не удалось прочитать папки",
  acilamadi: "Не удалось открыть файл",
  farkAlinamadi: "Не удалось показать различия",
  kaydedilemedi: "Не сохранено",

  yerelDosya: "только локальный файл",
  metni: (ad) => `Текст файла ${ad}`,
  farkiGor: "Показать различия",
  fark: "Различия перед сохранением",
  farkEksik: (sayi) => `Не показано строк: ${s(sayi)}.`,
  sirVar: (satir) =>
    `В строке ${s(satir)} есть что-то похожее на ключ или пароль. Агенты читают этот файл; если это там не нужно, убери перед сохранением.`,
  kaydet: "Сохранить",
  iptal: "Отмена",
  kaydedilmedi: "Есть несохранённые изменения.",
  birak: "Отбросить изменения",
  duzenlemeyeDon: "Продолжить правку",
  kaydedildi: "Сохранено. Прежний текст лежит здесь:",
  degisti: "Файл тем временем изменился на диске",
  degistiNeden: "Ничего не сохранено; твой текст остался здесь.",
  yeniHaliyleKarsilastir: "Сравнить с новой версией",
};
