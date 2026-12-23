export const tr = {
  soru: "Bu sohbet vault'una kaydedilsin mi?",
  aciklama:
    "Evet dersen vault'unda bir not açılır ve sohbet ilerledikçe yazılır. Sohbet her durumda solda kalır.",
  kapali: (klasor: string) =>
    `Evet dersen vault açılır ve sohbet orada bir nota yazılır: ${klasor}. Sohbet her durumda solda kalır.`,
  evet: "Evet, kaydet",
  hayir: "Hayır, kaydetme",
  once: "Mesajın gitmeden önce bunu seç.",
  isaret: "vault'ta",
  isaretAciklama: "Bu sohbetin notunu vault'ta aç",
  ayar: "Sohbetleri vault'a kaydet",
  ayarAciklama:
    "Her yeni sohbette sorabilir ya da cevabı baştan verebilirsin. Sohbetler her durumda solda kalır.",
  sor: "Sor",
  hep: "Hep kaydet",
  hic: "Hiç kaydetme",
  /** The vault's folder for such notes. */
  klasor: "Sohbetler",
  /** Above the user's messages in a note. */
  sen: "Sen",
  dosyalar: "Değişen dosyalar",
};

export type KayitMetinleri = typeof tr;
