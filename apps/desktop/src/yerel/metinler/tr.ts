import type { LocalNotice } from "../../protokol/uretilen/LocalNotice";

const bildirimler: Record<LocalNotice, string> = {
  server_unreachable:
    "Model sunucusu cevap vermiyor. Sunucuyu başlatıp mesajını yeniden gönder; oturum açık kalır.",
  model_missing: "Sunucu çalışıyor ama bu modeli artık sunmuyor.",
  refused: "Sunucu isteği geri çevirdi. Model belleğe sığmamış olabilir.",
  cut_short: "Bağlantı cevap bitmeden koptu; gelen kısım yukarıda.",
  unreadable: "Sunucu okunamayan bir şey gönderdi; cevap burada kesildi.",
  empty: "Model boş cevap verdi.",
  length_limit: "Cevap uzunluk sınırına gelince kesildi. Sürdürmesini isteyebilirsin.",
  context_full: "Bu mesaj tek başına modelin alabileceğinden uzun. Kısaltıp yeniden gönder.",
  history_shortened: "Konuşma modele sığmadı; en eski mesajlar bu cevapta hesaba katılmadı.",
  tool_call_ignored:
    "Model bir araç kullanmak istedi. Yerel modeller araç kullanamaz; çalıştırılmadı.",
};

export const tr = {
  /** Stands where another agent's name would, as in "Yerel · qwen3-coder:30b". */
  ad: "Yerel",
  urun: "Yerel modeller",
  burada: "Bu bilgisayarda",
  acikModel: (n: number) => `${n} model açık`,
  kotaYok: "kota yok",
  modelVeSunucu: (n: number, sunucular: string) => `${n} model · ${sunucular}`,
  bulunamadiKisa: "model bulunamadı",
  kapaliKisa: "arama kapalı",
  acikYokKisa: "açık model yok",
  araniyor: "aranıyor",
  bulunamadi: "Yerel model bulunamadı",
  bulunamadiAciklama:
    "Phoenix yalnızca bu bilgisayara (127.0.0.1) bakar: Ollama, LM Studio, llama.cpp, vLLM ve Jan. Sunucuyu başlatıp yeniden tara.",
  kapali: "Yerel model arama kapalı",
  kapaliDurum: "Kapalı",
  kapaliAciklama:
    "Henüz hiçbir sunucuya bakılmadı. Açınca yalnızca bu bilgisayardaki (127.0.0.1) sunuculara bakılır.",
  ara: "Yerel modelleri ara",
  acikYok: "Açık yerel model yok",
  acikYokAciklama: (n: number) =>
    `${n} model bulundu. Kullanmak istediğini aç; açmadığın modele hiçbir şey gönderilmez.`,
  modelSec: "Model seç",
  bulundu: (n: number) => `${n} model bulundu`,
  kartBulunamadi:
    "Ollama ya da LM Studio çalışmıyor. Yalnızca bu bilgisayardaki sunuculara bakılır.",
  hazirMetni:
    "Phoenix yazdıklarını yalnızca bu bilgisayardaki sunucuya gönderir. Yalnızca sohbet eder, araç kullanmaz.",
  basla: "Yerel modelle başla",
  ipucu: (proje: string) => `${proje} · yalnızca sohbet, araç yok · Enter gönderir`,
  kullanilamiyor: "Bu yerel model açık değil. Hesaplar ve modeller sayfasından açabilirsin.",
  ucretsiz: "Yerel modeller ücretsizdir",
  bildirimler,
};

export type YerelMetinleri = typeof tr;
