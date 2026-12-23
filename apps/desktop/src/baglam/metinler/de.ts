import type { BaglamMetinleri } from "./tr";

export const de: BaglamMetinleri = {
  baslik: "Kontext",
  kullanilmis: (n: number) => `${n} % belegt`,
  olculmedi: "Der Kontext wurde noch nicht gemessen.",
  yeniSohbet: "Sobald der Chat beginnt, siehst du hier, wie voll sein Kontext ist.",
  dokumYok: (ajan: string) => `${ajan} verrät nicht, was den Kontext füllt.`,
  esige: (n: string) => `Noch ${n} Token bis zur automatischen Verdichtung`,
  esik: "Automatisch verdichten ab",
  esikOtomatik: "Automatisch",
  esikAciklama:
    "Ein niedriger Wert verbraucht weniger von deinem Limit; der Agent fasst ältere Nachrichten früher zusammen. Gilt für alle Chats.",
  sikistir: "Chat verdichten",
  sikistirilamadi: "Der Chat konnte nicht verdichtet werden; er läuft wie bisher weiter.",
  sikistirildi: "Kontext verdichtet",
  sonradan: "bei Bedarf geladen",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "Systemprompt",
    system_tools: "Systemwerkzeuge",
    mcp_tools: "MCP-Werkzeuge",
    mcp_instructions: "Anweisungen der MCP-Server",
    custom_agents: "Eigene Agenten",
    memory_files: "Speicherdateien",
    skills: "Skills",
    messages: "Nachrichten",
    autocompact_buffer: "Für die Verdichtung reserviert",
    free_space: "Freier Platz",
  },
};
