import type { KurulumMetinleri } from "./tr";

export const id: KurulumMetinleri = {
  ekleme: "Jangan tambahkan",
  eklendi: "ditambahkan",
  eklenmedi: "tidak ditambahkan",
  ajan: {
    baslik: (ad) => `Saran agen: ${ad}`,
    model: "Modelnya",
    yetkiler: "Izinnya",
    sec: "Pilih model dan izinnya di sini; nanti kamu juga bisa mengubahnya di Pengaturan › Agen.",
    nerede: "Agen ini ada di Pengaturan › Agen; di sana kamu bisa mengubah atau menghapusnya.",
    roluAc: "Lihat seluruh perkenalan",
    roluKapat: "Tutup perkenalan",
    ekle: "Tambahkan",
    eklenemedi: "Agen tidak ditambahkan",
    adAlinmis: "Kamu sudah punya agen dengan nama ini.",
  },
  kaynak: {
    baslik: "Keterampilan di GitHub",
    sor: "Agen ingin melihat keterampilan di alamat ini. Phoenix tidak terhubung ke sana sebelum kamu menekan Lihat.",
    bak: "Lihat",
    bakma: "Jangan lihat",
    yenidenBak: "Lihat lagi",
    bakiliyor: "Phoenix sedang melihat keterampilan di alamat ini…",
    uyari:
      "Ini ditulis orang lain dan belum diperiksa siapa pun. Agen mengikuti teks keterampilan yang kamu tambahkan; baca dulu teksnya.",
    yok: "Tidak ada keterampilan di alamat ini.",
    ulasilamadi:
      "Alamat tidak dapat dijangkau. Repositorinya harus publik; periksa juga koneksimu.",
    zatenVar: "sudah ada",
    gosterilemiyor:
      "Sebagian teksnya tidak tampil apa adanya di sini: mungkin contoh kata sandi yang disamarkan atau karakter tak terlihat. Kamu tetap bisa menambahkannya.",
    disarida: (n) =>
      `Ada ${n.toLocaleString("id")} keterampilan lagi yang tidak ditampilkan di sini. Minta foldernya kepada agen.`,
    secilenleriEkle: "Tambahkan yang dipilih",
    eklenenler: (adlar) => `Ditambahkan: ${adlar}. Dipakai di obrolan yang dimulai setelah ini.`,
    eklenemedi: "Ada yang tidak ditambahkan",
    yapilamadi: "Tidak berhasil",
  },
};
