import type { AdaSorMetinleri } from "./tr";

export const ru: AdaSorMetinleri = {
  yerTutucu: "Спросить Phoenix",
  devam: "Продолжить",
  gonder: "Спросить",
  kapat: "Закрыть (Esc)",
  yeni: "Новый вопрос",
  secim: (secili) => `ИИ и модель: ${secili}`,
  yer: (secili) => `Где работает: ${secili}`,
  yerler: "Где работает",
  projesiz: "Без проекта",
  projeGerek: (ajan) =>
    `${ajan} не может работать без проекта: его нельзя удержать в одной папке. Открой проект в Phoenix или выбери другой ИИ.`,
  kaydedilir: "Записывается в vault",
  kaydedilmez: "Не записывается в vault",
  baslamadi: "Чат не запустился. Проверь в Phoenix, готов ли ИИ.",
  gitmedi: "Сообщение не отправлено. Попробуй ещё раз или открой его в чате.",
  bilgisayarAcik: "Может работать с компьютером",
  bilgisayarKapali: "Не может работать с компьютером",
  bilgisayarOlmadi:
    "Не удалось изменить. Причина указана в Phoenix: Настройки, раздел безопасности.",
  ayar: {
    ad: "Спросить на острове",
    aciklama:
      "Нажми эти клавиши в любой программе, чтобы спросить; ответ появится на острове. Чат остаётся в Phoenix, твой экран не отправляется.",
    baskasinda: "Эти клавиши занимает другая программа. Выбери другие.",
    yok: "На этой системе пока не работает.",
    adaKapali: "Не работает, пока остров выключен.",
    tuslar: {
      kapali: "Выключено",
      ctrl_shift: "Ctrl + Shift + Пробел",
      alt: "Alt + Пробел",
      ctrl_alt: "Ctrl + Alt + Пробел",
    },
  },
};
