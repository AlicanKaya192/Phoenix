/** Sessions without a project, and suggested ones (v5b.py `projesiz`). */
export const tr = {
  projesiz: "Projesiz",
  projesizOturum: "Projesiz oturum",
  geciciKlasor: "geçici klasör",
  aciklama: "Proje gerektirmeyen işler için; ajan boş bir geçici klasörde başlar.",
  basla: "Projesiz başla",
  yer: "Oturumun yeri",
  yeniSohbet: "Yeni sohbet",
  acilis: "Ne konuşalım?",
  acilisNotu:
    "Ajan dosyalara yalnızca bu sohbetin geçici klasöründe dokunur. Komutlar dışarı çıkabildiği için her komut sana sorulur.",
  hazirlaniyor: "Geçici klasör hazırlanıyor…",
  hazirlanamadi: "Geçici klasör açılamadı.",
  yenidenDene: "Yeniden dene",
  sinir: "Ajanın dosya araçları yalnızca bu geçici klasörde okur ve yazar.",
  /** Phoenix cannot keep a shell command inside a folder, and says so. */
  kabuk:
    "Kabuk komutları klasörün dışına çıkabilir; Phoenix bunu engelleyemez, bu yüzden her komutu sana sorar.",
  silinmez: "Phoenix bu klasörü silmez.",
  /** Of an agent that asks before it changes something, but not before it reads. */
  disariOkur: (ajan: string) =>
    `${ajan} dosyaları yalnızca bu sohbetin geçici klasöründe değiştirir; bilgisayarındaki başka dosyaları sormadan okuyabilir.`,
  ajanOlmaz: (ajan: string) =>
    `${ajan} projesiz oturumda kullanılamaz: bir eklentinin ajanı bu klasörde tutulamıyor.`,
  dosyaEkle: "Dosya ekle",
  kopyalandi: (adlar: string) => `Oturumun klasörüne kopyalandı: ${adlar}`,
  sirDosyasi: (ad: string) => `${ad} kopyalanmadı: adı bir anahtar ya da parola dosyasının adı.`,
  kopyalanamadi: (ad: string) => `${ad} kopyalanamadı.`,
  eklenemedi: "Dosya eklenemedi.",
  okumaEngellendi: "Okuma engellendi: geçici klasörün dışında",
  yazmaEngellendi: "Yazma engellendi: geçici klasörün dışında",
  engelAciklama:
    "Projesiz oturumun dosya izni geçici klasörle sınırlıdır. Dosyayı oturuma ekleyebilir ya da projede yeni oturum açabilirsin.",
  onerilenler: "Önerilen oturumlar",
  yerelGecmis: "yerel geçmişten",
  neden: {
    message_waiting: "Yazdığın mesaj ajana ulaşmadı",
    unfinished: "Tur yarım kaldı",
    failed: "Son tur hatayla bitti",
  },
  surdur: "Sürdür",
  /** The accessible name of the button above. */
  surdurAdi: (baslik: string) => `Sürdür: ${baslik}`,
  yalnizYerel:
    "Öneriler yalnızca bu bilgisayardaki oturum geçmişinden çıkar; hiçbir yere gönderilmez.",
};

export type ProjesizMetinleri = typeof tr;
