import type { YerelApiMetinleri } from "./tr";

export const id: YerelApiMetinleri = {
  baslik: "API lokal",
  ayar: "Izinkan skrip di komputer ini bertanya kepada Phoenix",
  aciklama:
    "Skrip buatanmu membaca obrolanmu atau mendengarkan apa yang terjadi. Skrip tidak bisa memulai obrolan, menulis pesan, atau memberi izin.",
  adres: "Alamat",
  adresAciklama: "Hanya bisa dihubungi dari komputer ini.",
  portYok: "Tidak ada port kosong. Matikan lalu nyalakan lagi.",
  anahtarlar: {
    read: {
      ad: "Kunci baca",
      aciklama: "Membaca daftar obrolan, keadaannya, dan apa yang ditulis.",
    },
    notify: {
      ad: "Kunci notifikasi",
      aciklama: "Hanya mendengar bahwa sesuatu terjadi; tidak melihat apa pun yang ditulis.",
    },
  },
  yok: "belum dibuat",
  olustur: "Buat",
  yenile: "Perbarui",
  yenileIpucu: "Membuat kunci baru; yang lama langsung tidak berlaku.",
  kaldir: "Hapus",
  kopyala: "Salin",
  kopyalandi: "Tersalin",
  kasa: "Kunci disimpan di gantungan kunci sistem operasi.",
  nasil: (baslik) => `Skrip mengirim kunci dalam header ${baslik}. Yang bisa ditanyakan:`,
  sorular: {
    status: "berapa agen yang bekerja dan berapa yang menunggumu",
    sessions: "obrolan dan keadaannya",
    messages: "apa yang ditulis dalam sebuah obrolan",
    events: "apa yang terjadi, secara langsung (dengan kunci notifikasi)",
  },
  sohbetYeri: "obrolan",
  uyari: {
    baslik: "Nyalakan API lokal",
    ne: "Program apa pun yang tahu kuncinya bisa bertanya kepada Phoenix selama berjalan di komputer ini.",
    risk: "Program yang mendapatkan kunci baca bisa membaca semua obrolanmu. Berikan hanya kepada skripmu sendiri.",
    koruma: "Perlindungan",
    korumalar: [
      "Hanya 127.0.0.1; perangkat lain di jaringan tidak bisa terhubung",
      "Halaman web ditolak meskipun tahu kuncinya",
      "Kunci terpisah untuk membaca dan notifikasi; keduanya tidak ada sampai kamu membuatnya",
      "Tidak ada kunci yang bisa memulai pekerjaan atau memberi izin",
    ],
    vazgec: "Batal",
    ac: "Nyalakan",
    kapat: "Tutup",
  },
  okunamadi: "API lokal tidak dapat dibaca",
  degismedi: "API lokal tidak berubah",
  sorun: {
    locked_by_policy: "Berkas kebijakan komputer ini tidak mengizinkannya.",
    vault_failed: "Gantungan kunci sistem operasi tidak menjawab.",
    key_missing: "Kunci ini sudah tidak ada. Buat lagi.",
  },
  politika: "Kebijakan mematikan API lokal.",
  denetimOkur: "ada kunci baca",
};
