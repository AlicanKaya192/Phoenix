import type { AdaSorMetinleri } from "./tr";

export const en: AdaSorMetinleri = {
  yerTutucu: "Ask Phoenix",
  devam: "Go on",
  gonder: "Ask",
  kapat: "Close (Esc)",
  yeni: "New question",
  secim: (secili) => `AI and model: ${secili}`,
  yer: (secili) => `Where it works: ${secili}`,
  yerler: "Where it works",
  projesiz: "No project",
  projeGerek: (ajan) =>
    `${ajan} cannot work without a project: there is no way to keep it in one folder. Open a project in Phoenix or pick another AI.`,
  kaydedilir: "Recorded in the vault",
  kaydedilmez: "Not recorded in the vault",
  baslamadi: "The chat could not start. See in Phoenix whether the AI is ready.",
  gitmedi: "The message was not sent. Try again or open it in the chat.",
  bilgisayarAcik: "Can use the computer",
  bilgisayarKapali: "Cannot use the computer",
  bilgisayarOlmadi: "It could not be changed. Phoenix says why under Settings, Security.",
  ayar: {
    ad: "Ask on the island",
    aciklama:
      "In any program, press these keys briefly to write, or hold them to speak; letting go sends it, and the answer shows on the island. The microphone is on only while you hold them. The chat stays in Phoenix, and your screen is not sent.",
    baskasinda: "Another program uses these keys. Pick others.",
    yok: "Does not work on this system yet.",
    adaKapali: "Does not work while the island is off.",
    tuslar: {
      kapali: "Off",
      ctrl_shift: "Ctrl + Shift + Space",
      alt: "Alt + Space",
      ctrl_alt: "Ctrl + Alt + Space",
    },
  },
};
