import type { BaglantiMetinleri } from "./tr";

export const id: BaglantiMetinleri = {
  ilkBaslik: "Hubungkan agen untuk memulai",
  baslik: "Hubungkan agen",
  kopukBaslik: "Saat ini tidak ada agen yang terhubung",
  kopukAciklama:
    "Sesimu tetap tersimpan. Setelah agen terhubung, kamu bisa melanjutkan dari tempat terakhir.",
  hazir: "Siap",
  girisGerekli: "Perlu masuk",
  kuruluDegil: "Tidak terpasang",
  desteklenmiyor: "Versi tidak didukung",
  denenmemis: "Versi belum diuji",
  pathteYok: "tidak ada di PATH",
  girisYapildi: "sudah masuk",
  hazirMetni: "Terhubung. Pemakaian muncul di bilah sisi bersama jawaban pesan pertamamu.",
  girisMetni: (urun) =>
    `Masuk dilakukan di layar ${urun} sendiri. Setelah selesai, kartu diperbarui dengan sendirinya.`,
  yokMetni:
    "Tidak ditemukan di komputer ini. Phoenix tidak memasangnya sendiri; halaman pemasangan dibuka di browser.",
  eskiMetni: (kurulu, enAz) =>
    `Terpasang ${kurulu}, minimal perlu ${enAz}. Sesi tidak dimulai sebelum CLI diperbarui.`,
  yeniMetni: (denenen) =>
    `Versi terbaru yang diuji adalah ${denenen}. Agen tetap terhubung; jika muncul permintaan izin yang tidak dikenal, sesi berhenti.`,
  basla: (ad) => `Mulai dengan ${ad}`,
  nasilGuncellerim: "Cara memperbarui",
  uyariylaBaglan: "Hubungkan dengan peringatan",
  yerTutucu: "Hubungkan agen dulu untuk menulis",
  ipucu: (proje) => `${proje} · izin: selalu tanya`,
  ajanBagliDegil: "Agen belum terhubung",
  hazirYok: "0 siap",
  bagliAjanYok: "tidak ada agen terhubung",
};
