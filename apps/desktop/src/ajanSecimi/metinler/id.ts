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
  gez: "pindah",
  sutun: "agen / model",
  sec: "pilih",
  kapat: "tutup",
};
