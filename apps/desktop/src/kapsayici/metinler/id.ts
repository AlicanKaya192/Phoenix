import type { KapsayiciMetinleri } from "./tr";

export const id: KapsayiciMetinleri = {
  baslik: "Berjalan di dalam kontainer",
  ayar: "Jalankan agen di dalam kontainer",
  aciklama:
    "Agen setiap obrolan baru dibuka di kontainer Docker-nya sendiri dan tidak melihat berkasmu di luar folder proyek. Obrolan lama berlanjut di tempat ia dimulai.",
  motor: {
    missing: "Docker tidak ditemukan di komputer ini. Kamu bisa memilih ini setelah memasangnya.",
    not_running: "Docker terpasang tetapi tidak berjalan. Buka Docker, lalu periksa lagi.",
    windows_containers:
      "Docker diatur ke kontainer Windows. Beralihlah ke kontainer Linux dari menu Docker.",
  },
  yenidenDenetle: "Periksa lagi",
  uyari:
    "Kontainer bukan isolasi penuh: kernelnya dipakai bersama kontainer lain. Agen bisa menulis ke folder proyek dan menjangkau alamat yang kamu izinkan.",
  imaj: {
    missing: "Kontainernya belum siap. Docker mengunduh sekitar 1 GB.",
    building: "Sedang disiapkan; ini bisa memakan beberapa menit.",
    failed: "Tidak bisa disiapkan.",
    ready: "Kontainernya siap.",
  },
  hazirla: "Siapkan",
  yenidenDene: "Coba lagi",
  hazirlaniyor: "Menyiapkan…",
  giris: (ajan: string) => `Cara ${ajan} menjangkau modelnya`,
  girisYollari: { key: "Kunci API", own: "Login sendiri" },
  girisAciklama: {
    key: "Kunci tidak pernah masuk ke kontainer; Phoenix menambahkannya ke setiap permintaan di luar. Kamu membayar sesuai pemakaian.",
    own: "Kamu login sekali di dalam kontainer dengan langgananmu. Login itu tetap di sana, tempat agen bisa membacanya.",
  },
  anahtar: "Kunci API",
  anahtarVar: "Kunci tersimpan di penyimpanan kredensial sistem operasi.",
  anahtarYok: "Belum ada kunci; agen tidak akan mulai tanpanya.",
  kaydet: "Simpan",
  kaldir: "Hapus",
  girisYap: "Login lewat terminal",
  girisDurumu: {
    var: "Sudah login di dalam kontainer.",
    yok: "Belum login di dalam kontainer.",
    bilinmiyor: "Status login terlihat setelah kontainer siap.",
  },
  cikis: "Alamat yang bisa dijangkau kontainer",
  cikisBos:
    "Daftar kosong: agen hanya menjangkau modelnya. Pencarian web, membaca halaman, dan mengunduh paket dimatikan.",
  cikisDolu:
    "Selain modelnya, agen hanya menjangkau alamat ini. Pencarian web milik model sendiri tidak dibatasi daftar ini.",
  adres: "Alamat",
  adresIpucu: "contoh: pypi.org",
  ekle: "Tambah",
  adresiKaldir: (adres: string) => `Hapus: ${adres}`,
  neler:
    "Hook dan konfigurasi Git serta folder .claude, .codex, dan .gemini hanya bisa dibaca di dalam kontainer. Agen di sana tidak bisa memakai komputermu, browsermu, atau server MCP-mu. Gemini dan agen plugin tidak berjalan di dalam kontainer.",
  temizle: "Hapus berkas kontainer",
  temizleAciklama:
    "Menghapus kontainer yang disiapkan, login di dalamnya, dan riwayat agen dari obrolan yang dimulai di sana.",
  sil: "Hapus",
  temizlensinMi: "Hapus berkas kontainer?",
  temizleNe:
    "Obrolan yang dimulai di sana tetap bisa dibaca di Phoenix, tetapi agen tidak bisa melanjutkannya. Ini tidak bisa dibatalkan.",
  vazgec: "Batal",
  okunamadi: "Pengaturan kontainer tidak bisa dibaca",
  degismedi: "Pengaturan kontainer tidak berubah",
  sorun: {
    bad_host: "Itu bukan nama domain. Tulis namanya saja, misalnya pypi.org; bukan alamat IP.",
    too_many_hosts: "Daftar penuh. Hapus dulu alamat yang tidak kamu pakai.",
    bad_key: "Itu tidak terlihat seperti kunci API.",
    vault_failed: "Penyimpanan kredensial sistem operasi tidak menjawab.",
    not_this_agent: "Agen ini tidak berjalan di dalam kontainer.",
    no_engine: "Docker tidak berjalan.",
    image_missing: "Siapkan kontainernya dulu.",
    engine_failed:
      "Docker tidak bisa melakukannya. Jika ada obrolan terbuka yang memakai kontainer, tutup dulu.",
  },
  isaret: "Di dalam kontainer",
  isaretNotu: "Agen obrolan ini berjalan di kontainer Docker.",
  baslamadi: "Agen tidak bisa mulai di kontainernya",
  engel: {
    not_this_agent:
      "Agen ini tidak berjalan di dalam kontainer. Pilih Claude atau Codex, atau matikan kontainer di Pengaturan → Keamanan dan izin.",
    no_engine:
      "Docker tidak berjalan. Buka Docker, atau matikan kontainer di Pengaturan → Keamanan dan izin.",
    image_missing: "Kontainernya belum siap. Siapkan di Pengaturan → Keamanan dan izin.",
    sign_in_missing:
      "Login di dalam kontainer belum ada. Tambahkan kunci atau login di Pengaturan → Keamanan dan izin.",
    not_started: "Docker tidak bisa membuka kontainer. Pastikan Docker berjalan, lalu coba lagi.",
  },
};
