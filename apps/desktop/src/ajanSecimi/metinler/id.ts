import type { SecimMetinleri } from "./tr";

export const id: SecimMetinleri = {
  menu: "Agen dan model",
  hazir: "siap",
  denenmemis: "siap · versi belum diuji",
  giris: "perlu masuk",
  kuruluDegil: "tidak terpasang",
  surumEski: "versi tidak didukung",
  model: (n) => `${n} model`,
  varsayilan: "bawaan",
  varsayilanModel: "Model bawaan",
  kendisiSecer: (cli) => `${cli} memilih sendiri`,
  cipVarsayilan: (ajan) => `${ajan} · model bawaan`,
  yenile: "Segarkan daftar",
  yukleniyor: (cli) => `${cli} sedang memberikan daftar model`,
  listeYok: "tidak ada daftar",
  alinamadi: "Daftar model tidak dapat diambil",
  alinamadiAciklama: (cli) =>
    `${cli} tidak memberikan daftarnya. Kamu bisa mulai dengan model bawaan.`,
  yenileniyor: "menyegarkan daftar",
  yenilenemedi: "daftar gagal disegarkan",
  caba: "Upaya",
  cabaVarsayilan: "Bawaan",
  cabalar: {
    none: "Mati",
    minimal: "Minimal",
    low: "Rendah",
    medium: "Sedang",
    high: "Tinggi",
    xhigh: "Sangat tinggi",
    max: "Maksimal",
  },
};
