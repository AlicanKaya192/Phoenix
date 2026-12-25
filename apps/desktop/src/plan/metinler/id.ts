import type { PlanMetinleri } from "./tr";

export const id: PlanMetinleri = {
  oncePlan: "Minta rencana dulu",
  planIsteme: "Berhenti meminta rencana",
  bekliyor: "Rencana · menunggu persetujuan",
  degisti: "Rencana berubah, perlu persetujuan ulang",
  onaylandi: "Rencana disetujui",
  reddedildi: "Rencana ditolak",
  onaylanmadi: "Rencana tidak disetujui",
  geriCekildi: "Rencana tidak berlaku lagi",
  adimSayisi: (sayi) => `${sayi} langkah`,
  oncekiGecersiz: "Persetujuan sebelumnya tidak berlaku lagi.",
  degistirilemedi: "Permintaan rencana tidak dapat diubah; tetap seperti semula.",
  reddet: "Tolak",
  onayla: "Setujui",
  yenidenOnayla: "Setujui ulang",
  ozetKaydedilir: "Saat kamu menyetujui, ringkasan rencana disimpan.",
  adimdanSonrasi: (no) => `Sampai disetujui ulang, langkah ${no} dan seterusnya tidak dijalankan.`,
  kabuk:
    "Persetujuan hanya mengizinkan penulisan ke berkas yang disebut dalam langkah. Perintah shell tidak bisa diikat ke suatu langkah: tanpa aturan izin darimu, setiap perintah yang tidak sekadar membaca tetap ditanyakan, bahkan pada setelan paling longgar.",
  dosyaYazmaz: "tidak menulis berkas",
  klasorunTamami: "seluruh folder",
  onaylananOzet: (saat) => `Ringkasan yang disetujui · ${saat}`,
  isaret: { added: "ditambahkan", removed: "dihapus", finished: "selesai" },
  onayAyraci: (sayi) => `Rencana disetujui · ${sayi} langkah · ringkasan disimpan`,
  adim: (no) => `Langkah ${no}`,
  adimBitti: (no) => `Langkah ${no} selesai`,
  onaysiz: "tidak disetujui, tidak dijalankan",
  ac: "Buka",
  kapat: "Tutup rencana",
  acik: "Terbuka di kanan",
  belge: {
    baslik: "Rencana",
    adimlar: "Langkah-langkah",
    cikarilan: "Langkah yang dihapus",
    no: "No.",
    adim: "Langkah",
    dosyalar: "File",
    durum: "Status",
  },
  ipucu: {
    isteniyor: (proje) =>
      `${proje} · rencana diminta dulu · langkah tanpa persetujuan tidak dijalankan`,
    izliyor: (proje) =>
      `${proje} · terikat pada rencana sesi utama · langkah tanpa persetujuan tidak dijalankan`,
    bekliyor: (proje) =>
      `${proje} · rencana menunggu persetujuan · langkah tanpa persetujuan tidak dijalankan`,
    yeniden: (proje) =>
      `${proje} · rencana menunggu persetujuan ulang · langkah tanpa persetujuan tidak dijalankan`,
  },
};
