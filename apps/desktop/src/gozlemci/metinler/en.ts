import type { GozlemciMetinleri } from "./tr";

export const en: GozlemciMetinleri = {
  baslik: "Watcher agent",
  ayar: "Have a second model watch the tool calls",
  aciklama: "It writes a warning into the chat when something looks suspicious.",
  modelYok: "Choose a model first.",
  model: "Model",
  modelAciklama:
    "With a local model nothing leaves this computer. A larger model sees more but uses up your allowance faster.",
  not: "It only warns: it allows nothing and stops no command. The model gets the last messages and the tool calls; secrets are hidden and what the tools return is not sent.",
  sinir: "A model outside this computer is asked at most 200 times a day.",
  politika: "The policy switches the watcher off.",
  degismedi: "The watcher was not changed",
  okunamadi: "The watcher could not be read",
  sorun: {
    no_model: "Choose a model first.",
    model_not_allowed: "This model is not switched on, or its provider is not allowed.",
    locked_by_policy: "This computer's policy file does not allow this.",
  },
  uyari: {
    baslik: (model) => `Turn the watcher on with ${model}?`,
    ne: (model) => `While agents work, ${model} looks at what they do and warns you.`,
    risk: "Tool calls and the last messages are sent to this model. That includes the chats of the other agents; the usage counts against that account.",
    koruma: "Protection",
    korumalar: [
      "The text goes through the secret scan first.",
      "What the tools return is not sent; long text in the calls is cut.",
      "The watcher cannot allow or stop anything.",
    ],
    vazgec: "Cancel",
    ac: "Turn on anyway",
    kapat: "Close",
  },
  kart: "Watcher warning",
  kartNotu: (model) => `${model} · only a warning, the work was not stopped`,
  bakamadi: {
    no_answer: "The watcher could not look at this work: the model gave no readable answer.",
    day_limit: "The watcher could not look at this work: today's 200 looks are used up.",
    model_gone: "The watcher could not look at this work: the chosen model is no longer on.",
  },
};
