export const tr = {
  baslik: "Bağlam",
  kullanilmis: (n: number) => `%${n} kullanılmış`,
  olculmedi: "Bağlam henüz ölçülmedi.",
  yeniSohbet: "Sohbet başlayınca bağlamın ne kadar dolduğu burada görünür.",
  dokumYok: (ajan: string) => `${ajan} bağlamının neyle dolduğunu söylemiyor.`,
  esige: (n: string) => `Otomatik sıkıştırmaya ${n} token`,
  esik: "Otomatik sıkıştırma eşiği",
  esikOtomatik: "Otomatik",
  esikAciklama:
    "Düşük değer kullanım sınırından daha az harcar; ajan eski mesajları daha erken özetler. Bütün sohbetlerde geçerlidir.",
  sikistir: "Sohbeti sıkıştır",
  sikistirilamadi: "Sohbet sıkıştırılamadı; eskisi gibi sürüyor.",
  sikistirildi: "Bağlam sıkıştırıldı",
  sonradan: "sonradan yüklenen",
  /** By the agent's own word for the part. */
  parcalar: {
    system_prompt: "Sistem istemi",
    system_tools: "Sistem araçları",
    mcp_tools: "MCP araçları",
    mcp_instructions: "MCP sunucusu talimatları",
    custom_agents: "Özel ajanlar",
    memory_files: "Bellek dosyaları",
    skills: "Beceriler",
    messages: "Mesajlar",
    autocompact_buffer: "Sıkıştırma için ayrılan",
    free_space: "Boş alan",
  },
};

export type BaglamMetinleri = typeof tr;
