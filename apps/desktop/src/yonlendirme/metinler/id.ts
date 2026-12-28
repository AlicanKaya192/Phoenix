import type { YonlendirmeMetinleri } from "./tr";

export const id: YonlendirmeMetinleri = {
  eklerle: "Temukan juga bentuk lain dari kata",
  eklerleAciklama:
    "Aturan dengan “berkas” juga cocok dengan “berkasnya”, dalam semua bahasa Phoenix. Jika dimatikan, hanya kata itu sendiri yang dihitung.",
  baslik: "Pemilihan model dengan aturan",
  anahtar: "Pilih model menurut ukuran tugas",
  uyari:
    "Setelah dinyalakan, setiap tugas pergi ke model yang dipilih aturanmu; tugas dan kode bisa pergi ke penyedia lain.",
  acBasligi: "Biarkan aturan memilih model?",
  acNotu: "Aturan tidak berlaku di obrolan yang modelnya kamu pilih sendiri.",
  ac: "Nyalakan",

  kurallar: "Aturan · dari atas, yang pertama cocok memilih",
  ornek: "contoh: saat sakelar menyala",
  sira: "Urutan",
  kosul: "Syarat",
  kademeVeModel: "Tingkat dan model",
  kademeler: { light: "Ringan", medium: "Sedang", heavy: "Berat" },
  bos: "Belum ada aturan. Tanpa aturan, setiap obrolan baru dimulai dengan model di bawah.",
  hicbiri: "Jika tidak ada yang cocok",
  hicbiriAciklama: "Obrolan baru dimulai dengan ini; obrolan yang terbuka tetap pada modelnya.",
  varsayilaniDuzenle: "Edit baris tanpa kecocokan",
  secenekler: (kural) => `${kural}: opsi`,
  duzenle: "Edit",
  yukari: "Pindah ke atas",
  asagi: "Pindah ke bawah",
  kendiSecer: (ajan) => `${ajan} · memilih modelnya sendiri`,
  tasindi: (kural, sira) => `${kural}: sekarang nomor ${sira}`,

  isTarifi: "Tugas",
  isTarifiOrnegi: "Tulis sebuah tugas; tidak ada yang dimulai, hanya terlihat aturan yang memilih.",
  planAcikmis: "Coba seolah rencana harus lebih dulu",
  secenKural: "Aturan yang memilih:",
  eslesenYok: "Tidak ada aturan yang cocok:",
  sorulur: "kamu ditanya dulu",

  yukseltme: "Naik tingkat",
  sor: "Tanya sebelum pindah ke model yang lebih mahal",
  sorAciklama: "Jika aturan memilih tingkat yang lebih mahal, tugas berhenti dan kamu ditanya.",

  ozet: {
    biri: (kelimeler) => `jika salah satu ini muncul: ${kelimeler}`,
    hepsi: (kelimeler) => `jika semua ini muncul: ${kelimeler}`,
    uzunluk: {
      enAz: (n) => `jika pesan minimal ${n} karakter`,
      enCok: (n) => `jika pesan maksimal ${n} karakter`,
      arasi: (a, b) => `jika pesan ${a} sampai ${b} karakter`,
    },
    dosya: {
      enAz: (n) => `jika ada minimal ${n} file`,
      enCok: (n) => `jika ada maksimal ${n} file`,
      arasi: (a, b) => `jika ada ${a} sampai ${b} file`,
    },
    plan: "jika rencana harus lebih dulu",
  },

  form: {
    yeni: "Tambah aturan",
    duzenle: "Edit aturan",
    varsayilan: "Jika tidak ada yang cocok",
    ad: "Syarat",
    adYardimi: "Tulis dengan kata-katamu. Kolom di bawah yang menentukan kecocokan.",
    biri: "Salah satu kata ini muncul",
    hepsi: "Semua kata ini muncul",
    kelimeYardimi: "Pisahkan dengan koma. Kata utuh yang dicari, huruf besar atau kecil sama.",
    uzunluk: "Panjang pesan, karakter",
    dosya: "File yang ditambahkan atau disebut",
    enAz: "minimal",
    enCok: "maksimal",
    plan: "Rencana harus lebih dulu",
    kademe: "Tingkat",
    kademeYardimi: "Kamu yang menentukan urutan biaya; Phoenix tidak tahu harga.",
    ajan: "Agen",
    model: "Model",
    modelYukleniyor: "Daftar model sedang datang",
    modelAlinamadi: "Daftar model tidak dapat dibaca",
    listedeYok: "tidak ada di daftar",
    kaydet: "Simpan",
    eksik: {
      ad: "Beri nama pada syarat.",
      kosul: "Isi setidaknya satu syarat.",
      sira: "Minimal tidak boleh lebih besar dari maksimal.",
      model: "Pilih sebuah model.",
    },
  },

  sorun: {
    locked_by_policy: (ajan) => `File kebijakan tidak mengizinkan ${ajan}`,
    agent_not_ready: (ajan) => `${ajan} tidak terhubung`,
    model_gone: (model) => `Model ini tidak ada lagi di daftar: ${model}`,
    local_model_off: (model) => `Model lokal ini tidak dinyalakan: ${model}`,
    needs_project: (ajan) => `${ajan} tidak bekerja tanpa proyek`,
  },

  kart: {
    baslik: "Pindah ke model yang lebih mahal?",
    kural: (no, ad) => `aturan ${no} · ${ad}`,
    kademe: (once, sonra) => `${once} → ${sonra} menurut urutanmu`,
    kademesiz: (sonra) => `${sonra} menurut urutanmu`,
    evet: (model) => `Ya, pindah ke ${model} untuk tugas ini`,
    hayir: (model) => `Tidak, lanjut dengan ${model}`,
    hayirYeni: (model) => `Tidak, mulai dengan ${model}`,
    not: "Pesanmu belum dikirim. Model tidak berubah tanpa persetujuanmu.",
    durdu: "Pesan tidak dikirim",
    durduNotu:
      "Aturan tidak dilewati dan model lain tidak dicoba. Perbaiki aturan atau agennya, lalu kirim lagi.",
    kurallariAc: "Buka aturan",
  },

  secti: {
    picked: (no) => `dipilih aturan ${no}`,
    approved: (no) => `aturan ${no} · kamu setujui`,
    declined: (no) => `aturan ${no} · kamu tolak`,
    other_agent: (no) => `aturan ${no} · ingin agen lain, tidak berubah`,
    varsayilan: "tidak ada aturan yang cocok",
  },
  kuralNo: (no) => `aturan ${no}`,

  kurallarSecsin: "Biarkan aturan memilih",
  cip: "Aturan memilih model",
};
