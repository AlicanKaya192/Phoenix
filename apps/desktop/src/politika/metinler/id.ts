import type { PolitikaMetinleri } from "./tr";

export const id: PolitikaMetinleri = {
  etkin: "Berkas kebijakan sedang berlaku",
  etkinAciklama:
    "Pengaturan yang terkunci tidak dapat dilonggarkan dari jendela, oleh agen, atau dari ponsel.",
  okunamadi: "Berkas kebijakan tidak dapat dibaca",
  okunamadiAciklama:
    "Phoenix dibuka dengan bawaan paling ketat. Pengaturan ini tetap terkunci sampai berkasnya diperbaiki.",
  yenidenOku: "Baca lagi",
  satir: (sayi) => `baris ${sayi}`,
  sorunlar: {
    place_unknown: "sistem tidak memberi tahu letak berkas",
    not_a_file: "di sini ada folder atau tautan, bukan berkas",
    too_large: "berkas terlalu besar",
    unreadable: "sistem tidak mengizinkan berkas dibaca",
    not_text: "berkas bukan teks UTF-8",
    syntax: "penulisan JSON salah",
    version_unknown: "nomor versi tidak ada atau tidak dikenal",
    key_unknown: "kunci yang tidak dikenal",
    key_repeated: "kunci yang sama ditulis dua kali",
    value_unknown: "nilai yang tidak dikenal",
  },

  enSiki: "Bawaan paling ketat.",
  enYuksekMod: (ad) => `Kebijakan membatasi mode paling jauh "${ad}".`,
  enCok: (ad) => `Kebijakan paling jauh mengizinkan "${ad}".`,
  izinVermez: (ad) => `Kebijakan tidak mengizinkan "${ad}".`,
  yalnizBunlar: "Kebijakan hanya mengizinkan penyedia ini.",
  hicbiri: "Kebijakan tidak mengizinkan penyedia mana pun.",
  kapatir: {
    mcp: "Kebijakan mematikan server MCP.",
    tasima: "Kebijakan tidak mengizinkan agen lain melanjutkan obrolan.",
    vault: "Kebijakan menutup vault bagi agen.",
    kayit: "Kebijakan mematikan penyimpanan izin.",
    yerel: "Kebijakan tidak mengizinkan model lokal.",
    uzak: "Kebijakan mematikan akses jarak jauh.",
    tetikleyici: "Kebijakan mematikan pemicu.",
    rutin: "Kebijakan mematikan rutinitas.",
    eklenti: "Kebijakan mematikan plugin.",
    bilgisayar: "Kebijakan mematikan pemakaian komputer.",
  },
  izinVerir: "Kebijakan mengizinkannya.",
  izinVerirMcp: "Kebijakan mengizinkannya; hanya server yang disetujui yang berjalan.",

  izinliSaglayicilar: "Penyedia yang diizinkan",
  yuzeyler: "Yang dicakup kebijakan",
  uzakErisim: "Akses jarak jauh",
  rutinler: "Rutinitas",
  sohbetTasima: "Melanjutkan dengan agen lain",
  vaultAjanlara: "Membuka vault bagi agen",
  not: "Hanya yang menyunting berkas dapat mengubah kebijakan. Phoenix tidak menulis ke berkas ini dan menolak panggilan agen yang menyebutnya.",

  ajanDurumu: "tidak diizinkan kebijakan",
  ajanBaslik: (urun) => `${urun} tidak dapat dipakai`,
  ajanAciklama: "Berkas kebijakan komputer ini tidak mengizinkan penyedia ini.",
  reddedildi: "Berkas kebijakan komputer ini tidak mengizinkannya.",

  denetim: {
    yok: "Tidak ada berkas kebijakan",
    yokAyrinti: "hanya kamu yang menentukan pengaturan",
    etkinAyrinti: "membatasi sejauh mana pengaturan berlaku",
    bozukAyrinti: "bawaan paling ketat berlaku",
    korunuyor: "Akun ini tidak dapat mengubah berkas kebijakan",
    korunmuyor: "Akun ini dapat mengubah berkas kebijakan",
    korunmuyorAyrinti:
      "agen juga berjalan dengan akun ini; Phoenix tidak melihat jalur yang disembunyikan, yang benar-benar melindungi berkas adalah izin sistem operasi",
    bakilamadi: "Izin sistem operasi pada berkas kebijakan tidak dapat diperiksa",
  },
};
