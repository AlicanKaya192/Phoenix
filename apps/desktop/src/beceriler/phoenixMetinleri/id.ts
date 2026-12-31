import type { PhoenixBeceriMetinleri } from "./tr";

export const id: PhoenixBeceriMetinleri = {
  baslik: "Skill Phoenix",
  anlatim:
    "Claude, Codex, dan Gemini melihat ke sini dulu; kalau tidak ada, mereka memakai skill dari programnya sendiri. Skill yang ditambahkan berlaku di chat berikutnya.",
  bos: "Kamu belum menambahkan skill.",
  duzenle: "Edit",
  kaldir: "Lepas",
  kaldirildi: "Dilepas. File-nya disimpan di sini:",
  yeni: "Skill baru",
  githubAra: "Cari di GitHub",
  hazirlar: "Skill siap pakai",
  hazirAnlatim:
    "Datang bersama Phoenix dan nonaktif. Yang kamu tambahkan menjadi aktif. Skill untuk Blender, Unity, dan Unreal aktif sendiri jika programnya ada di komputer ini; yang kamu hapus tetap nonaktif.",
  ekle: "Tambah",
  eklendi: "Ditambahkan",
  ad: "Nama",
  adIpucu: "contoh-skill",
  neZaman: "Kapan dipakai",
  neZamanIpucu: "Agen memilih skill dari kalimat ini",
  metin: "Apa yang dilakukan",
  metinIpucu: "Tulis langkah-langkahnya",
  kaydet: "Simpan",
  vazgec: "Batal",
  aramaKutusu: "Cari skill di GitHub",
  aramaIpucu: "Contoh: changelog",
  ara: "Cari",
  araniyor: "Mencari di GitHub…",
  aramaNotu: "Kata yang kamu ketik dikirim ke GitHub, tidak ada data lain tentangmu.",
  baskasininMetni:
    "Ini ditulis orang lain dan belum diperiksa siapa pun. Agen mengikuti teks skill yang kamu tambahkan; baca dulu teksnya.",
  bulunamadi: "Tidak ada skill yang cocok.",
  lisansYok: "lisensi tidak disebutkan",
  metniGor: "Lihat teksnya",
  metniGizle: "Sembunyikan teks",
  indirVeEkle: "Unduh dan tambah",
  sayfasi: "Buka halamannya di GitHub",
  gizliMetin:
    "Teksnya berisi karakter tak terlihat: agen membacanya, kamu tidak melihatnya. Kamu tetap bisa menambahkannya.",
  yalnizProgram: "Skill ini hanya dipakai program yang membacanya.",
  phoenixeEkle: "Tambah ke Phoenix",
  degismedi: "Skill tidak ditambahkan",
  kaldirilamadi: "Skill tidak dilepas",
  aranamadi: "Pencarian gagal",
  dosya: (n) => `${n.toLocaleString("id")} file`,
  program: (n) =>
    `${n.toLocaleString("id")} file program; Phoenix tidak menjalankannya, dan kalau agen ingin, pengaturan izinmu yang menentukan.`,
  yildiz: (n) => `${n.toLocaleString("id")} bintang`,
  sorun: {
    bad_name: "Nama hanya boleh berisi huruf kecil Inggris, angka, dan tanda hubung.",
    empty: "Tulis kapan dipakai dan apa yang dilakukan.",
    taken: "Phoenix sudah punya skill dengan nama ini.",
    gone: "Sudah tidak ada di tempatnya. Coba lagi.",
    too_large: "Terlalu besar: paling banyak 200 file dan 5 MB.",
    link: "Berisi tautan ke tempat lain atau nama file yang tidak diterima.",
    hidden_text: "Teksnya berisi karakter tak terlihat: agen membacanya, kamu tidak melihatnya.",
    unreachable: "Tidak semua file bisa diunduh. Periksa koneksimu dan coba lagi.",
    unwritable: "Tidak bisa ditulis ke disk.",
  },
  aramaSorunu: {
    no_words: "Ketik kata yang dicari.",
    no_answer: "GitHub tidak menjawab. Periksa koneksimu dan coba lagi.",
    too_many: "GitHub membatasi jumlah pencarian per menit. Coba lagi semenit lagi.",
  },
  hazir: {
    "clean-code": {
      ad: "Kode bersih",
      anlatim: "Nama, bagian kecil, dan yang tidak perlu disentuh saat menulis kode",
    },
    "tests-first": {
      ad: "Tes dulu",
      anlatim: "Menulis tes yang gagal sebelum fitur atau perbaikan",
    },
    "find-the-cause": {
      ad: "Temukan penyebab",
      anlatim: "Mencari akar masalah sebelum mengubah apa pun",
    },
    "review-a-change": {
      ad: "Tinjau perubahan",
      anlatim: "Meninjau perubahan dalam beberapa putaran dengan bukti",
    },
    "plan-first": {
      ad: "Rencana dulu",
      anlatim: "Menulis rencana singkat yang bisa diperiksa sebelum pekerjaan besar",
    },
    "release-notes": {
      ad: "Catatan rilis",
      anlatim: "Menulis perubahan dari sudut pandang pengguna",
    },
    blender: { ad: "Blender", anlatim: "Membuat model, adegan, dan render di Blender" },
    unity: { ad: "Unity", anlatim: "Membuat skrip, adegan, tes, dan build di proyek Unity" },
    unreal: {
      ad: "Unreal Engine",
      anlatim: "Membuat level, objek, dan C++ di proyek Unreal Engine",
    },
  },
};
