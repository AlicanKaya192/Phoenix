/** The draft of settings an agent shows (v5d.py `draft_card`). */
export const tr = {
  baslik: "Ayar taslağı",
  uygulanamaz: "Bu taslak uygulanamaz",
  hal: {
    acik: "uygulanmadı",
    eskidi: "yerine yenisi geldi",
    saved: "kaydedildi",
    dismissed: "iptal edildi",
    undone: "geri alındı",
  },
  fark: "fark",
  zatenBoyle: "zaten böyle",
  uymuyor: "bu değer verilemez",
  /** On a card with nothing else, and on one where other rows can be saved. */
  listeninDisinda: "listenin dışında",
  degistirmez: "taslakla değişmez",
  izinlerKapali:
    "Güvenlik ve izin ayarları taslakla değiştirilemez; onları Ayarlar'da kendin değiştirirsin.",
  digerleriKapali:
    "Taslak yalnızca görünüm ayarlarını değiştirebilir; ötekileri Ayarlar'da kendin değiştirirsin.",
  listeDisi:
    "Taslak yalnızca izin listesindeki görünüm ayarlarını değiştirebilir. İzin kartı, uyarı metni, kanca, MCP, rutin ve politika bu listenin dışındadır.",
  degerUymuyor: "Önerilen değer bu ayarın sınırlarının dışında.",
  degismez: "Kaydet demeden hiçbir ayar değişmez.",
  geriAlinca: "Geri alırsan ayarlar bu taslaktan önceki değerlerine döner.",
  geriAl: "Geri al",
  kapat: "Kapat",
  olmadi: "Olmadı: taslak bu arada değişmiş ya da kapanmış olabilir. Hiçbir ayar değişmedi.",
  alanlar: {
    permission_cards: "İzin kartları",
    policy_file: "Politika dosyası",
    hooks: "Kanca",
    mcp_servers: "MCP sunucuları",
    routines: "Rutin",
    vault: "Vault",
    accounts: "Hesaplar",
    sounds: "Sesler",
    language: "Dil",
  },
};

export type TaslakMetinleri = typeof tr;
