import type { CamMetinleri } from "./tr";

export const id: CamMetinleri = {
  grup: "Latar dan kaca",
  anahtar: "Gambar latar dan kaca",
  anahtarAciklama:
    "Menaruh gambar di belakang jendela; obrolan dan bilah sisi menjadi kaca buram. Bawaannya mati.",
  saydamlikAzaltilmis:
    "Kaca sedang tidak diterapkan karena sistemmu diatur untuk mengurangi transparansi.",
  onizleme: "Pratinjau",
  ornek: {
    oturumlar: "Sesi",
    seciliOturum: "Tombol kembali di pelajaran",
    ikinciOturum: "Skema langsung: pelajaran SQL",
    ucuncuOturum: "Draf CHANGELOG 2.1.1",
    anaMetin: "Teks utama terlihat seperti ini di atas kaca",
    ikincilMetin: "Teks sekunder: jam, petunjuk, dan baris status",
    opak: "Kotak kode, perbedaan, dan persetujuan tetap pekat",
    yaz: "Tulis ke Phoenix",
  },
  okunurluk: "Keterbacaan",
  okunurlukNotu: "di titik tersulit pada gambar yang dipilih",
  anaMetin: "Teks utama",
  ikincilMetin: "Teks sekunder",
  esik: (oran: string) => `Perlu minimal ${oran} (WCAG AA); lapisan terendah dihitung dari sini.`,
  gorsel: "Gambar",
  gorselNotu: "dari komputermu; tidak dikirim ke internet",
  manzaralar: { "kor-vadisi": "Lembah Bara", "ogle-yaylasi": "Padang Siang" },
  dosyadanSec: "Pilih dari berkas",
  bulunamadi: (dosya: string) => `${dosya} tidak ditemukan`,
  acilamadi: (dosya: string) => `${dosya} tidak dapat dibuka`,
  ortuCekildi: {
    karsit: "Gambar ini punya bagian yang sangat terang dan sangat gelap.",
    diger: "Gambar ini perlu lapisan yang lebih tebal.",
    sonuc: (taban: string) =>
      `Di bawah lapisan ${taban}, teks sekunder tidak terbaca; lapisan terendah dinaikkan dan lapisan disesuaikan ke nilai itu.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "Berkas yang kamu pilih sudah tidak ada di tempatnya.", aciklama: "" },
    unreadable: {
      baslik: "Gambar tidak dapat dibuka.",
      aciklama: "Berkas rusak atau tidak dapat dibaca.",
    },
    too_large: { baslik: "Gambar terlalu besar.", aciklama: "Maksimal 20 MB dan 64 megapiksel." },
    unsupported: {
      baslik: "Berkas ini tidak dapat dipakai.",
      aciklama: "Hanya gambar PNG, JPEG, dan WebP yang dapat dibuka.",
    },
    failed: {
      baslik: "Gambar tidak dapat dimuat.",
      aciklama: "Phoenix tidak dapat menjangkau berkas itu.",
    },
  },
  hazirDonuldu: "Gambar bawaan dipakai sebagai gantinya.",
  yenidenSec: "Pilih lagi",
  ortu: "Lapisan",
  ortuNotu: "nilai rendah menampilkan lebih banyak gambar",
  taban: (yuzde: string) => `terendah ${yuzde}`,
  bulaniklik: "Keburaman",
  camNerede: "Letak kaca",
  yer: { hepsi: "Obrolan dan bilah sisi", kenar: "Hanya bilah sisi" },
  dip: "Kode, perbedaan, kotak persetujuan, dan kotak pesan selalu pekat. Lapisan terendah dihitung dari bagian paling terang dan paling gelap pada gambar pilihanmu; tidak bisa lebih rendah dari itu.",
};
