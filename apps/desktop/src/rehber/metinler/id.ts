import type { RehberMetinleri } from "./tr";

export const id: RehberMetinleri = {
  baslik: "Kenali Phoenix",
  bolumler: "Bagian",
  kapat: "Tutup pengenalan",
  geri: "Kembali",
  ileri: "Lanjut",
  basla: "Mulai",
  kacinci: (sira, toplam) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "Agenmu",
    baslik: "Bekerja dengan akunmu sendiri",
    metin:
      "Phoenix menyatukan Claude, Codex, dan Gemini di komputermu dalam satu jendela. Kamu masuk dengan langganan sendiri; Phoenix tidak pernah melihat kata sandimu. Menghubungkan satu saja sudah cukup untuk memulai. Obrolan lama dari Claude Code, Codex, Antigravity, dan ChatGPT bisa kamu bawa lewat menu dan lanjutkan di sini.",
    dugme: "Buka akunmu",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} dan ${kod}`,
    baslik: (sohbet, kod) => `${sohbet} untuk pertanyaan, ${kod} untuk proyek`,
    metin: (sohbet, kod) =>
      `Dua ikon di kiri atas berpindah sisi. Di ${sohbet} kamu bertanya serta meminta teks dan berkas. Di ${kod} kamu memilih folder, lalu agen bekerja dengan berkas di dalamnya. Jika Blender, Unity, atau Unreal Engine ada di komputermu, agen juga bisa bekerja di program itu.`,
    sohbetOrnekleri: ["Sederhanakan teks ini", "Buat tabel anggaran bulanan"],
    kodOrnekleri: ["Cari tahu kenapa tes gagal, lalu perbaiki", "Tata ulang halaman masuk"],
  },
  izin: {
    ad: "Izin",
    baslik: "Kamu ditanya sebelum hal penting dilakukan",
    metin:
      "Saat agen ingin menjalankan perintah, kartu seperti ini muncul. Kamu bisa mengizinkannya sekali, memintanya tidak bertanya lagi untuk hal yang sama, atau menolak. Perintah yang menghapus data selalu ditanyakan.",
    dugme: "Pilih apa yang ditanyakan",
  },
  ada: {
    ad: "Pulau",
    baslik: "Lihat apa yang dikerjakan saat Phoenix di latar belakang",
    metin:
      "Pulau adalah jendela kecil di tepi atas layar. Saat agen bekerja, langkah yang sedang dikerjakan tampil di sana. Arahkan penunjuk ke atasnya untuk melihat langkahnya; jika perlu izin, kamu menjawab langsung di situ.",
    dugme: "Atur pulau",
    is: "Siapkan tugas",
    adimlar: ["Baca tugas", "Kumpulkan sumber", "Tulis jawaban", "Simpan berkas"],
  },
  sesli: {
    ad: "Berbicara",
    baslik: "Ucapkan “Phoenix” dulu, lalu permintaanmu",
    metin:
      "Mikrofon hanya menunggu namanya, jadi awali setiap permintaan dengan “Phoenix”. Bila pulau terbuka, kamu sudah didengar. Di bawahnya tertulis model mana yang sedang kamu ajak bicara. Kamu juga bisa menyela dengan cara yang sama saat ia bekerja. Berkas suara diunduh sekali saja di pengaturan. Bahasa Turki dan Inggris sudah siap, delapan bahasa lain kamu pilih di pengaturan; suara Tionghoa diunduh tersendiri. Suaramu diubah menjadi teks di komputer ini dan tidak disimpan.",
    tusAciklama:
      "Menyalakan dan mematikan mikrofon di program apa pun. Pilih sekarang atau nanti di pengaturan.",
    dugme: "Aktifkan suara",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "Membuka dan memakai program" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "Menjawab dengan singkat" },
      { soz: "Phoenix, switch to Opus", ne: "Mengganti model" },
      { soz: "Phoenix, have Claude write a game", ne: "Memberikan tugas ke agen lain" },
      { soz: "Phoenix, step back", ne: "Menghilang dari layar" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Catatan dan obrolan di foldermu sendiri",
    metin:
      "Vault adalah folder biasa di komputermu dan diaktifkan di pengaturan. Jika memakai Obsidian, kamu bisa menghubungkan vault sendiri atau menyalin catatannya. Saat memulai obrolan baru, kamu ditanya apakah obrolan itu disimpan di sana. Agen hanya membaca catatanmu jika kamu mengizinkannya.",
    dugme: "Atur vault",
    klasorler: ["Obrolan", "Keputusan", "Ide", "Proyek"],
    not: "Rencana akhir pekan",
    satirlar: ["Berangkat Sabtu pagi.", "Dua pilihan hotel:"],
    bag: "Perbandingan hotel",
  },
  harita: {
    ad: "Peta vault",
    baslik: "Semua catatanmu di sekeliling otak",
    metin:
      "Peta ini menyambutmu saat vault dibuka. Catatan yang baru berubah ada di dekat otak, yang lama lebih jauh; setiap irisan adalah satu folder. Klik sebuah nama untuk membuka catatannya. Kamu juga bisa beralih ke tampilan kelompok dan bidang.",
  },
  telefon: {
    ad: "Ponsel",
    baslik: "Lanjutkan dari ponsel saat meninggalkan meja",
    metin:
      "Pasang aplikasi Phoenix di ponsel Android-mu dan pasangkan dengan komputer ini. Kamu membaca obrolan, menulis kepada agen, dan menjawab permintaannya. Untuk itu komputer harus menyala dan berada di jaringan yang sama dengan ponsel.",
    dugme: "Tambah ponsel",
    sohbetler: ["Tabel anggaran bulanan", "Halaman masuk", "Rencana akhir pekan"],
  },
  kisayollar: {
    ad: "Pintasan",
    baslik: "Tombol yang paling sering kamu pakai",
    metin:
      "Semuanya bisa diubah di pengaturan. Pengenalan ini ada di menu kiri atas; buka lagi kapan saja.",
    dugme: "Semua pintasan",
    yeni: "Obrolan baru",
    ara: "Cari di obrolan",
    palet: "Temukan perintah lewat namanya",
    ayarlar: "Pengaturan",
  },
};
