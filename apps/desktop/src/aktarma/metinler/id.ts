import type { AktarmaMetinleri } from "./tr";

export const id: AktarmaMetinleri = {
  baslik: "Bawa obrolan dari aplikasi lain",
  nereden: "Dari",
  dosyadan: "ChatGPT dan claude.ai",
  ara: "Cari judul atau proyek",
  sohbet: (n) => `${n} obrolan`,
  mesaj: (n) => `${n} pesan`,
  adsiz: "Obrolan tanpa judul",
  projesiz: "Tanpa proyek",
  projeninHepsi: (ad) => `${ad}: semua obrolan`,
  hepsi: "Semua",
  burada: "Di Phoenix",
  okunuyor: "Membaca obrolan…",
  yok: (ad) => `Tidak ada obrolan ${ad} yang bisa dibawa di komputer ini.`,
  dosyaAnlat:
    "Obrolan ini ada di akunmu, bukan di komputermu. Ekspor datamu (ChatGPT: Pengaturan, Kontrol data; claude.ai: Pengaturan, Privasi). Buka file ZIP yang kamu terima lewat email, lalu pilih foldernya.",
  klasorSec: "Pilih folder",
  baskaKlasor: "Pilih folder lain",
  dosyaSorunu: {
    no_chats:
      "Tidak ada obrolan di folder ini. Seharusnya ada file conversations.json di dalamnya.",
    too_large: "File ini terlalu besar untuk dibaca.",
    unreadable: "Folder tidak bisa dibaca.",
  },
  nasilSurer: {
    claude:
      "Obrolan disalin, aslinya tetap di tempatnya. Saat kamu menulis, Claude melanjutkan dari tempat terakhir.",
    codex:
      "Obrolan disalin, aslinya tetap di tempatnya. Saat kamu menulis, Codex melanjutkan dari tempat terakhir.",
    gemini:
      "Obrolan disalin, aslinya tetap di tempatnya. Saat kamu menulis, Gemini menerima teks percakapan dan melanjutkan dari sana.",
    dosya:
      "Obrolan ChatGPT berlanjut dengan Codex, obrolan claude.ai dengan Claude. Saat kamu menulis, agen menerima teks percakapan.",
  },
  secili: (n) => `${n} dipilih`,
  vazgec: "Batal",
  aktar: "Bawa masuk",
  aktariliyor: "Sedang dibawa…",
  eksik: (n) => `${n} obrolan tidak bisa dibaca; yang lain sudah masuk.`,
  olmadi: "Gagal. Coba lagi.",
  aktarildi: (ad) => `Obrolan ini dibawa dari ${ad}`,
  asliDuruyor: "Aslinya masih di sana, tidak berubah.",
  kapat: "Tutup",
};
