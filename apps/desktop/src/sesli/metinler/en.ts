import type { SesliMetinleri } from "./tr";

export const en: SesliMetinleri = {
  dinliyor: "Listening",
  duydu: "Heard you",
  gitmedi: "Could not ask",
  konusuyor: "Saying the answer",
  sustur: "Quiet",
  kapat: "Close",
  tasi: "Drag to move",
  yaziyor: "Writing",
  secenekler: "The choices:",
  sormaz: {
    baslik: "Works without asking in this chat",
    alt: "You said “allow everything” aloud. What cannot be undone is still asked.",
    geri: "Ask again",
  },
  mikrofon: {
    kapat: "Turn the microphone off",
    ac: "Turn the microphone on",
    kapandi: "Microphone off",
    acildi: "Microphone on",
  },
  anlik: {
    ses: (yuzde) => `Volume ${yuzde}%`,
    sessiz: "Muted",
    play: "Music is playing",
    pause: "Music stopped",
    next: "Next track",
    previous: "Previous track",
    calanYok: "Nothing is playing",
    parlaklik: (yuzde) => `Brightness ${yuzde}%`,
    pil: (yuzde, sarjda) => `Battery ${yuzde}%${sarjda ? ", plugged in" : ""}`,
    goruntu: "The screenshot is in your pictures",
    tamam: "Done",
    aciliyor: (ad) => `Opening ${ad}`,
  },
  ayar: {
    grup: "Talking to Phoenix",
    dinle: "Listen for “Phoenix”",
    dinleAciklama:
      "The microphone stays on and waits only for the word “Phoenix”. What you say is turned into text on this computer and is not kept. You can give a permission by voice too; what deletes data you confirm by hand only. When you ask for the weather, only the city and the day go to open-meteo.com.",
    adaKapali: "Does not work while the island is off.",
    dinliyor: "Listening. Say something like “Phoenix, what time is it?”",
    hazirlaniyor: "Getting ready…",
    dinlemeDosyasi: (boyut: string) =>
      `The listening model has to be downloaded first: ${boyut}, once, from huggingface.co.`,
    kart: "Listen with the graphics card",
    kartDosyasi: (boyut: string) =>
      `Your graphics card can hear you faster and with fewer mistakes. Its model is ${boyut}, downloaded once from huggingface.co.`,
    sesDosyasi: (boyut: string) =>
      `The voice model has to be downloaded first: ${boyut}, once, from huggingface.co. Until then answers are shown on the screen.`,
    indir: "Download",
    durdur: "Stop",
    iniyor: (yuzde: number) => `Downloading: ${yuzde}%`,
    indirilemedi: {
      unreachable:
        "Could not download. Check your internet connection; it goes on where it stopped.",
      wrong: "The file that came was not the expected one and was deleted. Try again.",
      not_kept: "The file could not be saved. Check that there is room on the disk.",
    },
    sagir: {
      no_microphone: "No microphone found. It starts listening by itself once you connect one.",
      not_allowed:
        "Windows does not allow the microphone: turn it on in Settings, Privacy & security, Microphone.",
      no_model: "The listening model could not be read.",
      unsupported: "Does not work on this computer yet.",
      gone: "Listening stopped. Turn it off and on again.",
    },
    dil: "The language you speak",
    dilAciklama:
      "The language files are shared, so there is nothing more to download. Outside Turkish and English, the agent and not Phoenix does things such as reminders and the weather, which takes a little longer.",
    cinceSes: "Chinese voice",
    cinceDosyasi: (boyut: string) =>
      `To hear answers in Chinese, a voice file of its own has to be downloaded: ${boyut}, once, from huggingface.co. Until then answers are shown on the screen. This language has only a woman's voice.`,
    cevap: "Answers",
    cevapAciklama:
      "How the answer comes when you speak. A chat begun this way is recorded in the vault without asking, unless “Never save” is chosen.",
    sormadan: "Do what I say without asking",
    sormadanAciklama:
      "Opening programs, drawing, writing files or searching the web waits for no permission. Deleting, sending, downloading and installing is still asked.",
    mikrofon: "Microphone",
    mikrofonAciklama:
      "While it is off, Phoenix does not hear you at all; everything else goes on. The microphone button on the island does the same.",
    mikrofonSimdiKapali: "The microphone is off. Phoenix does not hear you.",
    mikrofonTusu: "Microphone shortcut",
    mikrofonTusuAciklama: "Turns the microphone off and on, whatever program you are in.",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Shift + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "Spoken", yazi: "Text on the screen" },
    ses: "Phoenix’s voice",
    sesAciklama: "The voice is made by AI on this computer.",
    sesler: { F1: "Woman", M4: "Man" },
    dene: "Listen",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "Where the text stands",
    yerAciklama:
      "It begins in the middle of the screen. Drag it where you like and it stays there.",
    ortala: "Move to the middle",
  },
};
