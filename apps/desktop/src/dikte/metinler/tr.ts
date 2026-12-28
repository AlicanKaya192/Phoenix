/** Dictating into the message field. */
export const tr = {
  sesleYaz: "Sesle yaz",
  dil: "Sesle yazma dili",
  dilAciklama: "Yazma kutusundaki mikrofona hangi dilde konuştuğun.",
  aciliyor: "Mikrofon açılıyor…",
  /** The models are still being loaded; what is said meanwhile is not lost. */
  ilkYazi: "Dinliyorum. İlk yazı birkaç saniye sürebilir; sen konuşmaya devam et.",
  dinliyor: "Dinliyorum. Duraksadıkça yazılır; bitirmek için Esc'e ya da mikrofona bas.",
  bitiyor: "Son sözlerin yazılıyor…",
  dosyaYok: (boyut: string) =>
    `Sesle yazmak için önce dinleme modeli inmeli: ${boyut}, bir kez, huggingface.co adresinden. Sesin bu bilgisayarda yazıya çevrilir, kaydedilmez.`,
  sorun: {
    no_microphone: "Mikrofon bulunamadı. Bağlayıp yeniden dene.",
    gone: "Dinleme beklenmedik biçimde durdu. Yazılanlar duruyor; yeniden başlatabilirsin.",
    baslamadi: "Dinleme başlatılamadı. Yeniden dene.",
  },
};
export type DikteMetinleri = typeof tr;
