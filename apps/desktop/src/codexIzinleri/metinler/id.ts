import type { CodexIzinMetinleri } from "./tr";

export const id: CodexIzinMetinleri = {
  grupNotu: "Phoenix tidak bisa memeriksa tindakan yang tidak ditanyakan Codex",
  neZamanSorsun: "Kapan Codex bertanya",
  nereyeYazabilsin: "Tempat Codex boleh menulis",
  onay: {
    every_action: {
      ad: "Tanya sebelum setiap tindakan",
      aciklama: "Bertanya kepadamu sebelum menjalankan perintah atau mengubah file.",
    },
    when_needed: {
      ad: "Tanya bila dirasa perlu",
      aciklama: "Codex menentukan kapan bertanya; beberapa tindakan tidak ditanyakan.",
    },
    never: {
      ad: "Jangan pernah bertanya",
      aciklama: "Tidak ada tindakan yang ditanyakan; Phoenix juga tidak bisa memeriksanya.",
    },
  },
  yazma: {
    read_only: { ad: "Hanya membaca", aciklama: "Membaca file dan tidak bisa mengubah satu pun." },
    project_folder: {
      ad: "Tulis di folder proyek",
      aciklama: "Hanya mengubah isi folder proyek yang dipilih.",
    },
    everywhere: {
      ad: "Tulis di mana saja",
      aciklama: "Bisa mengubah setiap folder yang bisa kamu akses di komputer ini.",
    },
  },
  varsayilan: "bawaan",
  varsayilanaDon: "Kembali ke bawaan",
  kabukNotu: (secenek) => `Kecuali Codex: "${secenek}" dipilih di bawah.`,
  uyariSatiri: "Peringatan pelonggaran",
  uyariSatiriAciklama: (secenek) =>
    `Mati untuk "${secenek}". Jika dinyalakan, peringatan muncul lagi saat kamu beralih ke pilihan ini.`,
  uyariyiAc: "Nyalakan lagi peringatan",
  gevsetme: {
    when_needed: {
      baslik: "Biarkan Codex lebih jarang bertanya?",
      ne: "Dengan setelan ini Codex menentukan sendiri tindakan mana yang ditanyakan kepadamu.",
      risk: "Dalam pengujian Phoenix, beberapa perintah dan perubahan file berjalan dengan setelan ini tanpa pernah sampai ke kartu persetujuan. Phoenix tidak bisa memeriksa tindakan yang tidak ditanyakan: aturan laranganmu dan peringatan perintah yang merusak juga tidak berlaku.",
    },
    never: {
      baslik: "Biarkan Codex tidak pernah bertanya?",
      ne: "Codex menjalankan perintah dan mengubah file tanpa bertanya kepadamu.",
      risk: "Tidak ada tindakan yang sampai ke kartu persetujuan dan Phoenix tidak bisa memeriksa satu pun: aturan laranganmu dan peringatan perintah yang merusak juga tidak berlaku. Perintah yang salah baru kamu lihat setelah dijalankan.",
    },
    everywhere: {
      baslik: "Biarkan Codex menulis di mana saja?",
      ne: "Codex juga bisa mengubah file di luar folder proyek.",
      risk: "Itu termasuk dokumenmu, file setelanmu, dan proyek lainmu. Perubahan di luar proyek tidak bisa dibatalkan dari riwayat Git proyek.",
    },
  },
  degismeyenler: "Yang tidak berubah",
  sorulanOnaydanGecer: "Setiap tindakan yang ditanyakan Codex tetap melewati persetujuanmu",
  yazmaYeriDegismez: "Tempat Codex boleh menulis tidak berubah",
  komutlarGorunur: "Perintah yang berjalan tetap terlihat di obrolan",
  sormaZamaniDegismez: "Kapan Codex bertanya tidak berubah",
  geriDonebilirsin: (secenek) => `Kamu bisa kembali ke bawaan kapan saja: "${secenek}"`,
  birDahaGosterme: "Jangan tampilkan peringatan ini lagi",
  birDahaGostermeAciklama:
    "Hanya untuk pilihan ini. Kamu bisa menyalakannya lagi dari halaman keamanan.",
  iptal: "Batal",
  yineDeDegistir: "Tetap ubah",
  kapat: "Tutup",
};
