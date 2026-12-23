import type { BilgisayarMetinleri } from "./tr";

export const id: BilgisayarMetinleri = {
  baslik: "Memakai komputer",
  ayar: "Izinkan agen bekerja di program lain",
  aciklama:
    "Claude, Codex, dan Gemini melihat jendela program yang kamu izinkan, lalu mengklik dan mengetik di dalamnya. Berlaku untuk obrolan yang dimulai sejak sekarang.",
  kipler: {
    off: "Mati",
    ask_every_action: "Tanya di setiap tindakan",
    ask_risky_only: "Tanya hanya jika berisiko",
  },
  sinirlar: [
    "Program mana yang dibuka ditanyakan di setiap obrolan.",
    "Phoenix, terminal, pengaturan sistem, dan pengelola kata sandi tidak pernah bisa dibuka.",
    "Agen tidak bisa mengetik di kolom kata sandi; kamu yang mengetiknya.",
    "Tombol yang tampak mengirim, menghapus, atau membeli selalu ditanyakan. Phoenix mengenali tombol dari nama yang diberikan programnya; nama yang menyesatkan tidak akan terdeteksi.",
    "Gambar jendela dikirim ke model agen; program agen bisa menyimpannya di catatannya sendiri.",
    "Ctrl+Alt+Esc langsung menutup semuanya, di program mana pun kamu berada.",
  ],
  acik: (ajan) => `${ajan} bisa bekerja di program lain`,
  kapat: "Hentikan",
  kart: {
    open: (ajan, uygulama) => `${ajan} ingin memakai ${uygulama}`,
    click: (ajan, uygulama) => `${ajan} ingin mengklik di ${uygulama}`,
    type: (ajan, uygulama) => `${ajan} ingin mengetik di ${uygulama}`,
    press: (ajan, uygulama) => `${ajan} ingin menekan tombol di ${uygulama}`,
  },
  riskli: "Mungkin berisiko",
  acmaNotu:
    "Jika kamu setuju, obrolan ini melihat jendela program itu beserta semua yang tampil di dalamnya. Kamu bisa menghentikannya kapan saja.",
  yazilacak: "Yang akan diketik",
  programinAdi: "Nama dari program:",
  adYok: "Program tidak memberi nama untuk tempat ini.",
  adimlar: {
    apps: "melihat program",
    open: "meminta program",
    look: "melihat jendela",
    click: "mengklik",
    type: "mengetik",
    press: "menekan tombol",
    scroll: "menggulir",
  },
};
