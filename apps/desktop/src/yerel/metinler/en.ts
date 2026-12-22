import type { YerelMetinleri } from "./tr";

export const en: YerelMetinleri = {
  ad: "Local",
  urun: "Local models",
  burada: "On this computer",
  acikModel: (n) => (n === 1 ? "1 model on" : `${n} models on`),
  kotaYok: "no quota",
  modelVeSunucu: (n, sunucular) => `${n === 1 ? "1 model" : `${n} models`} · ${sunucular}`,
  bulunamadiKisa: "no model found",
  kapaliKisa: "search is off",
  acikYokKisa: "no model on",
  araniyor: "searching",
  bulunamadi: "No local model found",
  bulunamadiAciklama:
    "Phoenix looks only at this computer (127.0.0.1): Ollama, LM Studio, llama.cpp, vLLM and Jan. Start the server and scan again.",
  kapali: "Local model search is off",
  kapaliDurum: "Off",
  kapaliAciklama:
    "No server has been looked at yet. Once on, only servers on this computer (127.0.0.1) are looked at.",
  ara: "Look for local models",
  acikYok: "No local model is on",
  acikYokAciklama: (n) =>
    `${n === 1 ? "1 model" : `${n} models`} found. Turn on the one you want to use; nothing is sent to a model you have not turned on.`,
  modelSec: "Choose a model",
  bulundu: (n) => (n === 1 ? "1 model found" : `${n} models found`),
  kartBulunamadi:
    "Neither Ollama nor LM Studio is running. Only servers on this computer are looked at.",
  hazirMetni:
    "Phoenix sends what you write only to the server on this computer. It only chats and uses no tools.",
  basla: "Start with a local model",
  ipucu: (proje) => `${proje} · chat only, no tools · Enter sends`,
  kullanilamiyor: "This local model is not on. You can turn it on under Accounts and models.",
  ucretsiz: "Local models are free",
  bildirimler: {
    server_unreachable:
      "The model server does not answer. Start it and send your message again; the session stays open.",
    model_missing: "The server is running but no longer offers this model.",
    refused: "The server refused the request. The model may not fit in memory.",
    cut_short: "The connection broke before the reply ended; what arrived is above.",
    unreadable: "The server sent something that cannot be read; the reply was cut off here.",
    empty: "The model gave an empty reply.",
    length_limit: "The reply was cut off at the length limit. You can ask it to go on.",
    context_full:
      "This message alone is longer than the model can take. Shorten it and send again.",
    history_shortened:
      "The conversation did not fit the model; the oldest messages were left out of this reply.",
    tool_call_ignored:
      "The model wanted to use a tool. Local models cannot use tools; nothing was run.",
  },
};
