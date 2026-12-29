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
    ad: "Agen Anda",
    baslik: "Bekerja dengan akun Anda sendiri",
    metin:
      "Phoenix menyatukan Claude, Codex, dan Gemini di komputer Anda dalam satu jendela. Anda masuk dengan langganan sendiri; Phoenix tidak pernah melihat kata sandi Anda. Menghubungkan satu saja sudah cukup untuk memulai.",
    dugme: "Buka akun Anda",
  },
  taraflar: {
    ad: (sohbet, kod) => `${sohbet} dan ${kod}`,
    baslik: (sohbet, kod) => `${sohbet} untuk pertanyaan, ${kod} untuk proyek`,
    metin: (sohbet, kod) =>
      `Dua ikon di kiri atas berpindah sisi. Di ${sohbet} Anda bertanya serta meminta teks dan berkas. Di ${kod} Anda memilih folder, lalu agen bekerja dengan berkas di dalamnya.`,
    sohbetOrnekleri: ["Sederhanakan teks ini", "Buat tabel anggaran bulanan"],
    kodOrnekleri: ["Cari tahu kenapa tes gagal, lalu perbaiki", "Tata ulang halaman masuk"],
  },
  izin: {
    ad: "Izin",
    baslik: "Anda ditanya sebelum hal penting dilakukan",
    metin:
      "Saat agen ingin menjalankan perintah, kartu seperti ini muncul. Anda bisa mengizinkannya sekali, memintanya tidak bertanya lagi untuk hal yang sama, atau menolak. Perintah yang menghapus data selalu ditanyakan.",
    dugme: "Pilih apa yang ditanyakan",
  },
  ada: {
    ad: "Pulau",
    baslik: "Lihat apa yang dikerjakan saat Phoenix di latar belakang",
    metin:
      "Pulau adalah jendela kecil di tepi atas layar. Saat agen bekerja, langkah yang sedang dikerjakan tampil di sana. Arahkan penunjuk ke atasnya untuk melihat langkahnya; jika perlu izin, Anda menjawab langsung di situ.",
    dugme: "Atur pulau",
    is: "Siapkan tugas",
    adimlar: ["Baca tugas", "Kumpulkan sumber", "Tulis jawaban", "Simpan berkas"],
  },
  sesli: {
    ad: "Berbicara",
    baslik: "Ucapkan “Phoenix” dulu, lalu permintaan Anda",
    metin:
      "Mikrofon hanya menunggu namanya, jadi awali setiap permintaan dengan “Phoenix”. Bila pulau terbuka, Anda sudah didengar. Anda juga bisa menyela dengan cara yang sama saat ia bekerja. Ia memahami bahasa Turki dan Inggris; suara Anda diubah menjadi teks di komputer ini dan tidak disimpan.",
    dugme: "Aktifkan suara",
    ornekler: [
      { soz: "Phoenix, open the calculator", ne: "Membuka dan memakai program" },
      { soz: "Phoenix, will it rain tomorrow?", ne: "Menjawab dengan singkat" },
      { soz: "Phoenix, step back", ne: "Menghilang dari layar" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Catatan dan obrolan di folder Anda sendiri",
    metin:
      "Vault adalah folder biasa di komputer Anda dan diaktifkan di pengaturan. Jika memakai Obsidian, Anda bisa menghubungkan vault sendiri atau menyalin catatannya. Saat memulai obrolan baru, Anda ditanya apakah obrolan itu disimpan di sana. Agen hanya membaca catatan Anda jika Anda mengizinkannya.",
    dugme: "Atur vault",
    klasorler: ["Obrolan", "Keputusan", "Ide", "Proyek"],
    not: "Rencana akhir pekan",
    satirlar: ["Berangkat Sabtu pagi.", "Dua pilihan hotel:"],
    bag: "Perbandingan hotel",
  },
  harita: {
    ad: "Peta vault",
    baslik: "Semua catatan Anda di sekeliling otak",
    metin:
      "Peta ini menyambut Anda saat vault dibuka. Catatan yang baru berubah ada di dekat otak, yang lama lebih jauh; setiap irisan adalah satu folder. Klik sebuah nama untuk membuka catatannya. Anda juga bisa beralih ke tampilan kelompok dan bidang.",
  },
  telefon: {
    ad: "Ponsel",
    baslik: "Lanjutkan dari ponsel saat meninggalkan meja",
    metin:
      "Pasang aplikasi Phoenix di ponsel Android Anda dan pasangkan dengan komputer ini. Anda membaca obrolan, menulis kepada agen, dan menjawab permintaannya. Untuk itu komputer harus menyala dan berada di jaringan yang sama dengan ponsel.",
    dugme: "Tambah ponsel",
    sohbetler: ["Tabel anggaran bulanan", "Halaman masuk", "Rencana akhir pekan"],
  },
  kisayollar: {
    ad: "Pintasan",
    baslik: "Tombol yang paling sering Anda pakai",
    metin:
      "Semuanya bisa diubah di pengaturan. Pengenalan ini ada di menu kiri atas; buka lagi kapan saja.",
    dugme: "Semua pintasan",
    yeni: "Obrolan baru",
    ara: "Cari di obrolan",
    palet: "Temukan perintah lewat namanya",
    ayarlar: "Pengaturan",
  },
};
