import { kisaSayi } from "../../ortak/sayi";
import type { TasimaMetinleri } from "./tr";

export const id: TasimaMetinleri = {
  ayar: "Pindahkan obrolan ke penyedia lain",
  ayarAciklama:
    "Jika aktif, obrolan di Claude bisa dipindahkan ke Codex dan sebaliknya. Anda selalu melihat teksnya lebih dulu.",
  acBasligi: "Aktifkan pemindahan obrolan",
  uyari: "Riwayat obrolan yang dipilih dikirim ke layanan penyedia lain.",
  koruma: "Perlindungan",
  korumaOnay: "Tidak ada yang dikirim sebelum Anda melihat dan menyetujui teksnya",
  korumaSir: "Teks yang mirip kunci atau kata sandi disamarkan lebih dulu",
  korumaIz: "Penalaran dan keluaran alat tidak pernah ikut",
  ac: "Aktifkan",
  iptal: "Batal",
  kapat: "Tutup",
  baslik: (ad) => `Pindahkan obrolan ke ${ad}`,
  kapaliGelir: "Fitur ini nonaktif secara bawaan di Pengaturan",
  hazirlaniyor: "Menyiapkan teks…",
  gidecekler: "Yang dikirim",
  tamMetin: "Seluruh teks yang dikirim",
  sen: "Anda",
  mesajDaha: (sayi) => `${sayi} pesan lagi`,
  tamaminiGoster: "Tampilkan semua",
  dahaAz: "Tampilkan sedikit",
  toplam: (mesaj, token) => `${mesaj} pesan · sekitar ${kisaSayi(token)} token`,
  sirTaramasi: "Pemindaian rahasia",
  maskelendi: (satir) => `${satir} baris disamarkan: teks mirip kunci`,
  sirYok: "tidak ada baris yang perlu disamarkan",
  uzunSohbet: "Obrolan panjang",
  disaridaKalan: (sayi) => `${sayi} pesan terlama tidak ikut`,
  kisaltilan: (sayi) => `hanya bagian awal dari ${sayi} pesan panjang yang ikut`,
  tasinmayanlar:
    "Penalaran dan keadaan alat tidak ikut; satu baris menyebut alat mana yang mengerjakan apa.",
  tasi: "Pindahkan",
  tasiniyor: "Memindahkan…",
  degisti:
    "Obrolan berubah sementara itu dan tidak ada yang dikirim. Teksnya baru; periksa sekali lagi.",
  hazirlanamadi: "Teks tidak dapat disiapkan. Tidak ada yang dikirim.",
  baslatilamadi: (ad) => `${ad} tidak dapat dijalankan. Tidak ada yang dikirim.`,
  gelen: (ad) => `Obrolan yang dipindahkan dari ${ad}`,
  araclar: (ad) => `${ad} · alat`,
  eskisiDuruyor: "Obrolan sebelumnya tetap seperti semula; ini salinan yang dipindahkan.",
};
