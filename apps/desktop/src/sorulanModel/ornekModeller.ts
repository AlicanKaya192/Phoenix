import type { Istemci } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";

const MODELLER: Record<string, string[]> = {
  claude: ["Opus 5.6", "Sonnet 5.6", "Haiku 5.5"],
  codex: ["GPT-6", "GPT-6 mini"],
  gemini: ["Gemini 4 Pro", "Gemini 4 Flash"],
};

const ornekModel = (ad: string): AgentModel => ({
  id: ad.toLowerCase().replaceAll(" ", "-"),
  name: ad,
  description: "",
  is_default: false,
});

/** Answers the design's samples: a short list for each agent, and one model on this computer. */
export const ORNEK_CEKIRDEK: Pick<Istemci, "istek"> = {
  istek: async (istek) => {
    if (istek.method === "list_models") {
      return { type: "models", models: (MODELLER[istek.params.agent] ?? []).map(ornekModel) };
    }
    if (istek.method === "find_local_models") {
      return {
        type: "local_models",
        local: {
          find: true,
          locked_by_policy: false,
          models: [
            {
              id: "ollama/qwen3-coder:30b",
              server: "ollama",
              address: "127.0.0.1:11434",
              name: "qwen3-coder:30b",
              size_bytes: null,
              parameters: null,
              quantization: null,
              enabled: true,
            },
          ],
        },
      };
    }
    return { type: "accepted" };
  },
};
