import type { BaglamMetinleri } from "./tr";

export const id: BaglamMetinleri = {
  baslik: "Konteks",
  kullanilmis: (n: number) => `${n}% terpakai`,
  olculmedi: "Konteks belum diukur.",
  yeniSohbet: "Setelah obrolan dimulai, seberapa penuh konteksnya terlihat di sini.",
  dokumYok: (ajan: string) => `${ajan} tidak memberi tahu apa yang mengisi konteksnya.`,
  esige: (n: string) => `${n} token lagi sebelum dipadatkan otomatis`,
  esik: "Ambang pemadatan otomatis",
  esikOtomatik: "Otomatis",
  esikAciklama:
    "Nilai lebih rendah memakai lebih sedikit batas Anda; agen merangkum pesan lama lebih awal. Berlaku untuk semua obrolan.",
  sikistir: "Padatkan obrolan",
  sikistirilamadi: "Obrolan tidak dapat dipadatkan; berlanjut seperti sebelumnya.",
  sikistirildi: "Konteks dipadatkan",
  sonradan: "dimuat saat diperlukan",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "Prompt sistem",
    system_tools: "Alat sistem",
    mcp_tools: "Alat MCP",
    mcp_instructions: "Instruksi server MCP",
    custom_agents: "Agen khusus",
    memory_files: "Berkas memori",
    skills: "Skill",
    messages: "Pesan",
    autocompact_buffer: "Dicadangkan untuk pemadatan",
    free_space: "Ruang kosong",
  },
};
