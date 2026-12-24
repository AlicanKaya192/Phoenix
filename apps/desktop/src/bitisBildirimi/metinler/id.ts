import type { BitisMetinleri } from "./tr";

export const id: BitisMetinleri = {
  baslik: "Pemberitahuan selesai",
  ayar: "Beri tahu sebuah alamat saat proses selesai",
  aciklama:
    "Setelah setiap proses, pesan kecil dikirim ke alamat yang kamu berikan, untuk layananmu sendiri seperti notifikasi ponsel atau otomasi rumah.",
  adresYok: "Simpan alamat dulu.",
  adres: "Alamat",
  adresAciklama: "Tujuan pesan. Hanya https.",
  yer: "https://contoh.example/phoenix",
  kaydet: "Simpan",
  degistir: "Ubah",
  vazgec: "Batal",
  kaldir: "Hapus",
  gonderilen: "Yang dikirim",
  not: "Apa pun yang ditulis tidak dikirim. Pengalihan tidak diikuti dan alamat jaringan internal ditolak. Alamat disimpan di gantungan kunci sistem operasi dan tidak ditampilkan lagi.",
  dene: "Kirim percobaan",
  degismedi: "Pemberitahuan selesai tidak berubah",
  okunamadi: "Pemberitahuan selesai tidak dapat dibaca",
  politika: "Kebijakan mematikan pemberitahuan selesai.",
  sonuclar: {
    delivered: "terkirim",
    redirected: "server mengalihkan ke alamat lain yang tidak diikuti",
    not_found: "alamat tidak ditemukan",
    inner_network: "alamat mengarah ke jaringan internal; tidak ada yang dikirim",
    unreachable: "tidak ada jawaban",
    address_lost: "alamat tidak dapat dibaca dari gantungan kunci; simpan lagi",
  },
  kabulEdilmedi: (kod) => `server tidak menerimanya (HTTP ${kod})`,
  son: (sonuc, zaman) => `Pesan terakhir: ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "Berkas kebijakan komputer ini tidak mengizinkannya.",
    vault_failed: "Gantungan kunci sistem operasi tidak menjawab.",
    no_address: "Simpan alamat dulu.",
    not_https: "Alamat harus diawali https://.",
    not_understood: "Ini bukan alamat web atau berisi karakter yang tidak diizinkan.",
    inner_network:
      "Alamat ini milik jaringan internal atau komputer ini. Hanya alamat di internet yang diterima.",
  },
};
