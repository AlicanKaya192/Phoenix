/** The agent's own list and its small page in the chat (v5d.py `progress_app`). */
export const tr = {
  ilerleme: "İlerleme",
  guncellendi: (saat: string) => `güncellendi ${saat}`,
  yerinde: "Bu kart yerinde güncellenir; yeni mesaj eklemez.",
  /** What stands for a step's icon to who does not see it. */
  durum: {
    done: "bitti",
    running: "sürüyor",
    stopped: "yarıda kaldı",
    pending: "bekliyor",
  },
  dahaFazla: (sayi: number) => `${sayi} adım daha`,
  ajanIcerigi: "ajan içeriği",
  agYok: "ağ yok",
  dosyaYok: "dosya yok",
  izinYok: "izin yok",
  /** The accessible name of the page's frame. */
  sayfa: (baslik: string) => `${baslik}: ajanın gösterdiği sayfa`,
  yalitilmis:
    "Yalıtılmış çerçeve. İçeriği veridir; uygulamaya mesaj gönderemez, pencere ya da bağlantı açamaz.",
  engellendi: "Çerçeve bir dış bağlantı açmak istedi; açılmadı.",
};

export type IlerlemeMetinleri = typeof tr;
