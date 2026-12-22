import type { YardimMetinleri } from "./tr";

export const id: YardimMetinleri = {
  buNe: (ad) => `${ad}: apa artinya`,
  neyiDegistirir: "Yang berubah",
  kabukKomutlari: {
    ne: "Perintah yang dijalankan agen di terminal, seperti tes, instalasi, dan git.",
    degisen:
      '"Selalu tanya" membawa setiap perintah kepadamu. "Jangan tanya untuk perintah aman" meloloskan perintah yang hanya membaca. "Jangan tanya" hanya menanyakan yang tampak merusak; aturan laranganmu tetap berlaku. Perintah yang tidak ditanyakan Codex berada di luar ini. Aturan membaca teks perintah; perintah yang menjangkau berkas tanpa menyebut namanya tidak terlihat.',
  },
  dosyaYazma: {
    ne: "Saat agen membuat atau mengubah file.",
    degisen:
      '"Selalu tanya" membawa setiap perubahan kepadamu. "Bebas di dalam proyek" meloloskan file biasa di proyek; file di luar proyek, setelan, dan skrip tetap ditanyakan.',
  },
  codexOnayi: {
    ne: "Kapan Codex bertanya kepadamu sebelum bertindak.",
    degisen:
      "Tindakan yang tidak ditanyakan tidak pernah sampai ke Phoenix, jadi aturan izinmu tidak berlaku di sana. Pilihan yang lebih longgar berlaku mulai pesan berikutnya; yang lebih ketat langsung menghentikan pekerjaan yang berjalan.",
  },
  codexYazma: {
    ne: "Tempat Codex boleh mengubah file.",
    degisen:
      'Saat "Hanya membaca" dipilih, perubahan file ditolak. "Tulis di mana saja" juga membuka bagian di luar proyek.',
  },
  sikiModAdi: "Mode ketat",
  sikiMod: {
    ne: "Pekerjaan yang dimulai dari ponsel hanya mengikuti aturan izin yang tersimpan di Phoenix.",
    degisen: "Daftar izin milik agen sendiri tidak dihitung di sini. Tidak bisa dimatikan.",
  },
};
