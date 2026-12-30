import type { HakkindaMetinleri } from "./tr";

export const en: HakkindaMetinleri = {
  ne: "Runs Claude, Codex and Gemini in one window, with your own account.",
  kopyala: "Copy version details",
  kopyalandi: "Copied",
  kopyalanamadi: "Could not be copied",
  giden: "What goes out to the internet",
  gidenler: {
    phoenix: {
      ad: "Phoenix itself",
      aciklama:
        "Sends no usage data and no crash reports. There is no Phoenix server that collects your data.",
    },
    surum: {
      ad: "Checking for updates",
      aciklama:
        "Asks github.com whether there is a new version and sends nothing about you. It can be switched off on this page.",
    },
    ajan: {
      ad: "What you write to an agent",
      aciklama:
        "Your message, the files you attach and what the agent reads go to the service of the agent you chose: Anthropic for Claude, OpenAI for Codex, Google for Gemini. With a model on this computer, none of it leaves.",
    },
    ses: {
      ad: "Your voice",
      aciklama:
        "Turned into text on this computer; no recording is kept. The text of what you say goes out like a message you type to the agent.",
    },
    hava: {
      ad: "Weather",
      aciklama:
        "When you ask aloud, the name and place of the city and the day go to open-meteo.com.",
    },
    model: {
      ad: "Voice models",
      aciklama:
        "Fetched from huggingface.co when you download them. After that they work without the internet.",
    },
    beceri: {
      ad: "Finding skills",
      aciklama: "If you search GitHub for skills, the words you type go to github.com.",
    },
    telegram: {
      ad: "Telegram",
      aciklama:
        "If you connect it, what you and your bot write passes through Telegram. It comes switched off.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "If you switch it on, your profile shows that you use Phoenix and how many agents are at work. Project names and messages are not sent.",
    },
    telefon: {
      ad: "Your phone",
      aciklama:
        "Connects to this computer directly in the same network, with no server in between.",
    },
  },
  parcalar: "Voice and weather",
  parcalarNot:
    "The voice models come with the larger installer; with the smaller one they are fetched when you ask for them.",
  whisper: "Turns what you say into text.",
  supertonic:
    "The voice of Phoenix. It is made by AI and may not be passed off as a real person's.",
  ema: "The Turkish woman's voice. It was designed by AI and belongs to no real person.",
  hava_verisi: "Weather data.",
  sayfasi: (ad) => `Open the page of ${ad}`,
  lisanslar: "Licences",
  kaynakAciklama: "Opens Phoenix's page on GitHub.",
  paketAciklama: (sayi) => `The ${sayi} packages in it, and code taken from other projects.`,
  paketler: (sayi) => `Packages (${sayi})`,
  alinan: "Code from others",
  ara: "Search packages or licences",
  paketYok: "No package has this name.",
  kapat: "Close",
};
