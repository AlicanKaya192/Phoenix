import type { WatcherModel } from "../protokol/uretilen/WatcherModel";

/** The name of a model on this computer without its server: `ollama/qwen3:4b` is `qwen3:4b`. */
export function yerelAd(kimlik: string): string {
  return kimlik.slice(kimlik.indexOf("/") + 1);
}

export function modelAdi(model: WatcherModel, claude: string): string {
  return model.kind === "claude" ? claude : yerelAd(model.id);
}
