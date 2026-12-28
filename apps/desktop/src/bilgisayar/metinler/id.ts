import type { BilgisayarMetinleri } from "./tr";

export const id: BilgisayarMetinleri = {
  baslik: "Memakai komputer",
  ayar: "Izinkan agen bekerja di program lain",
  aciklama:
    "Claude, Codex, dan Gemini melihat jendela program yang kamu izinkan, lalu mengklik dan mengetik di dalamnya. Di obrolan yang terbuka berlaku mulai pesanmu berikutnya; di Codex hanya di obrolan baru.",
  kipler: {
    off: "Mati",
    ask_every_action: "Tanya di setiap tindakan",
    ask_risky_only: "Tanya hanya jika berisiko",
  },
  sinirlar: [
    "Program mana yang dibuka ditanyakan di setiap obrolan.",
    "Phoenix, terminal, pengaturan sistem, dan pengelola kata sandi tetap tertutup sampai kamu membukanya di bawah.",
    "Agen tidak bisa mengetik di kolom kata sandi sampai kamu mengizinkannya di bawah. Isinya juga tidak terlihat olehnya: di gambar kolom itu ditutup. Phoenix mengenali kolom dari keterangan program.",
    "Tombol yang tampak mengirim, menghapus, atau membeli ditanyakan dulu. Phoenix mengenali tombol dari nama yang diberikan programnya; nama yang menyesatkan tidak akan terdeteksi.",
    "Gambar jendela dikirim ke model agen; program agen bisa menyimpannya di catatannya sendiri.",
    "Ctrl+Alt+Esc langsung menutup semuanya, di program mana pun kamu berada.",
  ],
  acik: (ajan) => `${ajan} bisa bekerja di program lain`,
  gosterir: (ajan) => `${ajan} bisa menunjukkan di layar, tetapi tidak bertindak`,
  kapat: "Hentikan",
  kart: {
    guide: (ajan, uygulama) => `${ajan} ingin memandumu di ${uygulama}`,
    open: (ajan, uygulama) => `${ajan} ingin memakai ${uygulama}`,
    click: (ajan, uygulama) => `${ajan} ingin mengklik di ${uygulama}`,
    drag: (ajan, uygulama) => `${ajan} ingin menyeret atau menggambar di ${uygulama}`,
    type: (ajan, uygulama) => `${ajan} ingin mengetik di ${uygulama}`,
    press: (ajan, uygulama) => `${ajan} ingin menekan tombol di ${uygulama}`,
  },
  riskli: "Mungkin berisiko",
  rehberNotu:
    "Jika kamu setuju, obrolan ini melihat jendela itu dan menaruh tanda di layarmu. Ia tidak bisa mengklik atau mengetik.",
  acmaNotu:
    "Jika kamu setuju, obrolan ini melihat jendela program itu beserta semua yang tampil di dalamnya. Kamu bisa menghentikannya kapan saja.",
  yazilacak: "Yang akan diketik",
  programinAdi: "Nama dari program:",
  adYok: "Program tidak memberi nama untuk tempat ini.",
  adimlar: {
    guide: "meminta untuk memandu",
    point: "menunjukkan",
    apps: "melihat program",
    open: "meminta program",
    look: "melihat jendela",
    click: "mengklik",
    drag: "menyeret",
    type: "mengetik",
    press: "menekan tombol",
    scroll: "menggulir",
  },
};
