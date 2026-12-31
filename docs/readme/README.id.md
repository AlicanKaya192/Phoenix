<p align="center"><img src="../../assets/phoenix-logo.svg" alt="Logo Phoenix" width="128"></p>

<h1 align="center">Phoenix</h1>

<p align="center">Program desktop yang menyahut saat namanya dipanggil, memakai komputermu untukmu, dan mengumpulkan agen AI-mu dalam satu jendela.</p>

<p align="center">
  <a href="../../README.md">English</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <strong>Bahasa Indonesia</strong> ·
  <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.zh.md">中文</a>
</p>

<p align="center"><a href="../video/phoenix.mp4"><img src="../images/video.webp" alt="Tonton video pengenalan Phoenix" width="820"></a></p>

Kamu bilang “Phoenix, open VS Code and write a neural network from scratch” (Phoenix, buka VS Code dan tulis jaringan saraf dari nol). Phoenix membuka programnya, menulis kodenya, menjalankannya, dan memberi tahu kalau sudah selesai. Sementara itu, jendela kecil di bagian atas layar, yaitu pulau, menampilkan langkah yang sedang dikerjakan.

Program yang sama juga kamu pakai untuk mengobrol dengan Claude, Codex, Gemini, dan model di komputermu sendiri. Semua ini disebut agen: AI yang menjawab pertanyaan dan juga bisa menulis berkas, menjalankan perintah, dan memakai program. Agen bekerja dengan akunmu, di komputermu. Phoenix tidak menjual akun dan tidak memungut biaya.

Untuk mulai, [pasang Phoenix](#pemasangan), hubungkan salah satu agenmu, lalu tulis pesan pertamamu. Setelah model suara terpasang, kamu juga bisa menyalakan fitur bicara.

**Daftar isi:** [Pulau dan suara](#pulau-dan-suaramu) · [Agen](#bekerja-dengan-agen) · [Izin](#izin-dan-keamanan) · [Ruang kendali](#ruang-kendali-dan-tim) · [Vault](#vault) · [Ponsel](#ponsel) · [Otomasi](#otomasi) · [Alat pengembang](#alat-pengembang) · [Tampilan](#tampilan-dan-pintasan) · [Privasi](#privasi) · [Pemasangan](#pemasangan) · [Membangun](#membangun-dari-kode-sumber) · [Pertanyaan](#pertanyaan-yang-sering-diajukan)

## Pulau dan suaramu

![Pulau di tepi atas layar menampilkan langkah yang sedang dikerjakan agen](../images/island.png)

Pulau adalah jendela kecil di tepi atas layar. Di program apa pun kamu berada, di situ kamu melihat apa yang sedang dikerjakan Phoenix, dan di situ pula kamu bicara dengannya.

### Bagaimana permintaan berjalan

1. **Kamu memanggilnya.** Mikrofon hanya menunggu kata “Phoenix”. Kalau pulau terbuka, berarti kamu sudah didengar; permintaanmu bisa kamu ucapkan dalam kalimat yang sama.
2. **Phoenix mengerjakannya.** Agen membuka program yang diperlukan dan melihat jendelanya. Di sana ia mengeklik, mengetik, menyeret, atau menggambar.
3. **Pulau menampilkan langkahnya.** Langkah yang sedang berjalan ditulis dengan bahasa sederhana. Arahkan kursor ke pulau untuk melihat semua langkah dan nomor langkah saat ini.
4. **Kamu mendengar hasilnya.** Setelah pekerjaan selesai, Phoenix mengatakannya dalam satu kalimat pendek. Kalau ia menanyakan sesuatu, kamu bisa menjawab tanpa menyebut namanya.

![Phoenix menulis jaringan saraf di VS Code, dengan langkah yang sedang berjalan tampil di pulau](../images/computer.png)

### Yang bisa kamu ucapkan

| Kamu bilang | Yang terjadi |
|---|---|
| “Phoenix, open VS Code and write a neural network from scratch” (Phoenix, buka VS Code dan tulis jaringan saraf dari nol) | Ia membuka VS Code, menulis kodenya, menjalankannya, dan memberi tahu kalau sudah selesai |
| “Phoenix, open the calculator” (Phoenix, buka kalkulator) | Programnya terbuka tanpa bertanya ke AI |
| “Phoenix, will it rain tomorrow?” (Phoenix, besok hujan tidak?) | Ia menyebutkan cuaca secara singkat; pertama kali, ia menanyakan kotamu |
| “Phoenix, remind me to turn off the oven in twenty minutes” (Phoenix, ingatkan aku mematikan oven dua puluh menit lagi) | Ia mengingatkanmu saat waktunya tiba |
| “Phoenix, set the volume to thirty percent” (Phoenix, atur volume ke tiga puluh persen) | Ia mengatur volume komputer |
| “Phoenix, take a screenshot” (Phoenix, ambil tangkapan layar) | Ia menyimpan gambarnya di folder Gambar |
| “Phoenix, how far are you?” (Phoenix, sudah sampai mana?) | Ia memberi tahu posisi pekerjaan yang sedang berjalan |
| “Phoenix, stop, make the house blue” (Phoenix, berhenti, buat rumahnya biru) | Ia meninggalkan pekerjaan yang berjalan dan beralih ke permintaan baru |
| “Phoenix, open a new chat” (Phoenix, buka obrolan baru) | Permintaanmu berikutnya dimulai di obrolan terpisah |
| “Phoenix, switch to Opus with low effort” (Phoenix, pindah ke Opus dengan upaya rendah) | Obrolan berlanjut dengan model itu; kalau tingkat upaya tidak disebut, ia bekerja dengan upaya tinggi |
| “Phoenix, have Claude write a calculator” (Phoenix, suruh Claude menulis kalkulator) | Claude mengerjakan tugas ini di obrolan tersendiri; kamu tetap berbicara dengan model pilihanmu |
| “Phoenix, which model are you using?” (Phoenix, kamu memakai model apa?) | Ia menyebutkan model dan tingkat upayanya, dan menampilkannya di pulau |
| “Phoenix, step back” (Phoenix, mundur dulu) | Ia menyingkir dari layar; pekerjaan yang berjalan tetap lanjut |

Kamu bisa meminta hal lain saat pekerjaan masih berjalan. Kalau permintaannya soal pekerjaan itu, ia ditambahkan ke sana. Kalau bukan, Phoenix menjawabnya secara terpisah dan pekerjaan pertama tidak berhenti. Kalau kamu menyebut namanya saat ia sedang bicara, ia diam dan mendengarkanmu. Perintah pendek untuk volume, kecerahan, musik, waktu, baterai, kunci layar, folder, dan gulir halaman dijalankan tanpa dikirim ke AI.

Saat kamu memanggil Phoenix, pulau menampilkan di bawah “Mendengarkan” model mana yang sedang kamu ajak bicara. Obrolan baru dimulai dengan model yang terakhir kamu pilih, di sini atau di jendela utama. Di pengaturan, pada bagian Jendela pulau, kamu juga bisa menetapkan model awal dan tingkat upayanya. Kalau model yang kamu sebut milik agen lain, obrolan yang sama berlanjut dengannya. Bersama pesanmu berikutnya, Phoenix memberikan apa yang sudah dibicarakan; teks yang mirip kunci atau kata sandi disembunyikan dulu, sedangkan jejak pikiran dan keluaran alat tidak ikut. Tugas yang kamu berikan ke model lain tanpa beralih berbeda: yang dikirim hanya permintaan itu, dan kalau permintaannya merujuk ke ucapanmu sebelumnya, kalimatmu yang sebelumnya juga.

### Yang ditanyakan dulu

- Untuk permintaan lewat suara, ia tidak menunggu izin untuk membuka program, menggambar, menulis berkas, atau mencari di web. Pengaturan ini bisa kamu matikan.
- Ia bertanya dulu sebelum menghapus, mengirim, mengunduh dari internet, atau memasang program. Cukup jawab “yes” (ya) atau “no” (tidak).
- Perintah yang menghapus data hanya bisa kamu setujui dengan tangan; suara saja tidak cukup.
- Kalau kamu bilang “allow everything” (izinkan semuanya), ia tidak bertanya lagi di obrolan itu. Hal yang tidak bisa dibatalkan tetap ditanyakan. “Ask me again” (tanya aku lagi) mengembalikan pertanyaannya.

### Pengaturan dan batasan

Fitur bicara dan pemakaian komputer awalnya mati. Fitur bicara kamu nyalakan di Pengaturan → Jendela pulau. Untuk saat ini, keduanya hanya berfungsi di Windows.

- Kalau permintaan lewat suara memerlukan program lain, Phoenix menyalakan pengaturan itu dan memberitahumu. Kalau “Kerjakan ucapanku tanpa bertanya” mati, ia bertanya dulu.
- Terminal, pengaturan sistem, pengelola kata sandi, dan jendela Phoenix sendiri tertutup bagi agen. Masing-masing bisa kamu buka secara terpisah di pengaturan.
- Kotak kata sandi ditutupi pada gambar yang dilihat agen. Phoenix mengenali kotak ini dari keterangan yang diberikan program tentangnya.
- Gambar jendela yang sedang dipakai dikirim ke model agen. Claude, Codex, dan Gemini bisa memakai komputer; model lokal tidak bisa.
- `Ctrl+Alt+Esc` langsung menghentikan agen memakai komputer, di program apa pun kamu berada.
- Tombol mikrofon di pulau mematikan pendengaran sepenuhnya. Pekerjaan yang berjalan tetap lanjut. Tombol sendiri untuk ini bisa diatur di pengenalan atau di pengaturan; berlaku di program apa pun.
- Phoenix memahami dan berbicara dalam sepuluh bahasa antarmuka. Ia mulai dalam bahasa Turki bila antarmukanya Turki dan dalam bahasa Inggris bila tidak; bahasa lain kamu pilih di pengaturan. Suara Tionghoa diunduh tersendiri. Jawabannya bisa kamu dengar dengan suara perempuan atau laki-laki, atau kamu baca sebagai teks di layar. Suaranya dibuat oleh AI di komputermu.

### Yang lain di pulau

- **Bertanya lewat tulisan:** Tekan singkat `Ctrl+Shift+Space` untuk membuka kotak teks. Kalau tombolnya kamu tahan sambil bicara, ucapanmu dikirim saat tombol dilepas.
- **Kartu izin:** Saat agen meminta izin, kartunya juga muncul di pulau. Tombol izin harus ditahan, jadi klik yang tidak sengaja tidak dihitung.
- **Menunjukkan jalan:** Agen bisa menandai di layarmu tempat yang harus kamu klik, tanpa mengekliknya sendiri.
- **Kartu tambahan:** Riwayat papan klip, daftar tugas, dan notifikasi dari program yang kamu pilih. Semuanya awalnya mati.
- **Tetap tersembunyi:** Pulau tidak terlihat saat berbagi layar dan di rekaman, dan tidak menutupi program layar penuh. Keduanya bisa kamu ubah.

## Bekerja dengan agen

![Obrolan dengan agen: jawaban, alat yang dipakai, dan kotak pesan](../images/chat.png)

| Agen | Cara kerjanya |
|---|---|
| Claude | Lewat program Claude Code di komputermu dan akunmu sendiri |
| Codex | Lewat program Codex CLI di komputermu dan akunmu sendiri |
| Gemini | Lewat program Antigravity CLI dari Google (`agy`) dan akunmu sendiri |
| Model lokal | Lewat Ollama, LM Studio, llama.cpp, vLLM, atau Jan; hanya mengobrol dan tidak memakai alat |
| Agen plugin | Program yang memakai Agent Client Protocol (ACP) dan datang bersama plugin |

CLI adalah program yang dijalankan dari baris perintah. Phoenix menjalankan program-program ini untukmu. Menghubungkan satu saja sudah cukup untuk mulai. Daftar model juga berasal dari agennya, jadi model baru akan muncul di sana.

- **Obrolan dan Kode:** Di Obrolan kamu bertanya dan minta dibuatkan teks serta berkas. Di Kode kamu memilih folder, lalu agen bekerja dengan berkas di dalamnya.
- **Berdampingan:** Kamu bisa membuka dua, empat, atau enam obrolan dalam satu jendela.
- **Menulis saat agen bekerja:** Pesanmu masuk antrean, langsung sampai ke agen yang sedang berjalan, atau menghentikan pekerjaan dan menggantikannya. Kamu yang memilih.
- **Bercabang:** Kamu bisa mencabangkan obrolan dari pesan mana pun, membuka subobrolan di bawahnya, atau menanyakan bagian teks yang kamu pilih di obrolan samping.
- **Utas:** Agen bisa membagi pekerjaan menjadi beberapa bagian. Tiap bagian terbuka di kanan dengan percakapannya sendiri.
- **Memanggil dengan `@`:** Ketik `@` di kotak pesan dan pilih agen lain, atau agen yang kamu buat sendiri. Pesanmu dikirim kepadanya bersama jawaban terakhir, dan terbuka di obrolan tersendiri.
- **Agen lain di obrolan yang sama:** Pilih model dari agen mana pun di menu model, dan obrolan langsung berlanjut dengannya. Agen baru membaca apa yang sudah dibicarakan, jadi bagian itu juga dikirim ke perusahaannya.
- **Membawa obrolanmu:** Lewat menu, kamu bisa membawa obrolan dari Claude Code, Codex, dan Antigravity, bahkan satu proyek sekaligus, lalu melanjutkannya di sini. Obrolan ChatGPT dan claude.ai diambil dari ekspor data akunmu. Obrolan disalin; aslinya tidak berubah.
- **Rencana dulu:** Kamu bisa minta agen membuat rencana dulu. Kamu mengomentari baris di rencana itu, dan pekerjaan baru dimulai setelah kamu setujui.
- **Menjadwalkan pesan:** Pesan dikirim satu jam lagi, pagi hari, atau saat jatah pemakaianmu diperbarui.
- **Mendikte:** Mikrofon di kotak pesan mengubah ucapanmu menjadi teks dalam sepuluh bahasa.
- **Pemilihan model:** Phoenix memilih model untuk tiap tugas berdasarkan aturan yang kamu tulis. Fitur ini awalnya mati.
- **Pemakaian:** Ia menampilkan berapa jatah akunmu yang sudah terpakai, sesuai laporan agen. Nilai yang tidak dilaporkan tidak ia perkirakan.

![Empat obrolan terbuka berdampingan dalam satu jendela](../images/side-by-side.png)

Kamu juga bisa membuat agen sendiri. Masing-masing kamu beri nama, peran, izin, aturan, dan karakter. Kalau mau, kamu juga memilih modelnya dan tingkat upayanya. Definisi ini tetap berlaku, model apa pun yang berjalan di bawahnya.

## Izin dan keamanan

![Kartu izin untuk sebuah perintah, beserta pilihan jawabannya](../images/permission.png)

Saat agen ingin menjalankan perintah, sebuah kartu muncul. Kamu bisa mengizinkannya sekali, menyuruhnya tidak bertanya lagi untuk hal yang sama di sesi ini, atau menolak dan menulis apa yang sebaiknya dilakukan. Perintah yang tampak merusak ditanyakan setiap kali.

- **Aturan perintah:** Untuk suatu pola, kamu menetapkan “Izinkan”, “Tanya”, atau “Larang”. Larangan tetap berlaku pada pengaturan “Jangan tanya”. Kamu bisa mengetik sebuah perintah dan melihat dulu apa keputusan aturanmu untuknya.
- **Tempat tertutup:** Berkas login para agen tertutup sejak awal. Phoenix bertanya dulu sebelum berkas berisi kunci seperti `.env` dibaca.
- **Meminta rahasia:** Kalau agen memerlukan kata sandi atau kunci, muncul kartu terpisah. Phoenix memberikan nilainya hanya kepada perintah itu dan menyembunyikannya di obrolan dan log.
- **Riwayat terenkripsi:** Riwayat sesi disimpan terenkripsi di komputermu. Kuncinya ada di gantungan kunci sistem operasi.
- **Kontainer:** Claude dan Codex bisa kamu jalankan di dalam kontainer Docker. Di sana agen tidak melihat berkasmu di luar folder proyek. Fitur ini awalnya mati.
- **Pengamat:** Model kedua bisa memperhatikan panggilan alat dan memperingatkanmu. Ia tidak menghentikan apa pun. Fitur ini awalnya mati.
- **Pemeriksaan dan kebijakan:** Pemeriksaan keamanan menampilkan pengaturan yang dilonggarkan dalam satu daftar. Pengelola komputer bisa membatasi lewat berkas kebijakan sejauh mana pengaturan boleh dilonggarkan.

Ada dua batasan yang perlu kamu tahu. Aturan perintah memeriksa teks perintah; aturan itu tidak mengenali perintah yang menjangkau berkas tanpa menyebut namanya. Kalau kamu melonggarkan pengaturan untuk Codex, Codex melakukan beberapa hal tanpa bertanya, dan Phoenix tidak bisa memeriksanya. Peringatan ini juga muncul di layar saat kamu mengubah pengaturan tersebut.

## Ruang kendali dan tim

![Ruang kendali dengan agen yang berjalan, aktivitasnya, dan keadaan komputer](../images/control-room.png)

Ruang kendali menampilkan semua agen yang berjalan dalam satu layar: apa yang mereka kerjakan, mana yang menunggu persetujuan, berapa banyak pemakaian yang sudah habis, dan seberapa sibuk komputernya. “Hentikan semua” menangguhkan semua agen.

- **Serah terima:** Kamu memberikan sebuah jawaban beserta catatanmu kepada agen lain. Phoenix, bukan modelnya, yang menuliskan siapa pengirimnya.
- **Ruang tim:** Agen dalam proyek yang sama saling menulis di ruang bersama. Kamu juga menulis di sana, memanggil salah satu dengan `@`, atau memilih pemimpin. Fitur ini awalnya mati, dan jumlah giliran yang bisa dimulai agen untuk satu sama lain dibatasi.
- **Papan tugas:** Kamu menulis tugas sebagai kartu dan memulai agen dari kartu itu. Agen bekerja di salinan kerjanya sendiri.
- **Antrean penggabungan:** Ia mencoba beberapa branch sekaligus di folder terpisah dan mencari mana yang menimbulkan masalah. Branch utama hanya berubah dengan persetujuanmu.
- **Memori proyek:** Agen mengusulkan sesuatu yang sudah ia pelajari. Kalau kamu setujui, sesi berikutnya dalam proyek yang sama bisa menemukannya.

## Vault

![Peta vault dengan catatan yang tersusun mengelilingi otak](../images/vault-map.png)

Vault adalah folder biasa yang menampung catatanmu, dan catatannya berupa berkas Markdown biasa. Kamu menyalakannya kalau mau.

- Saat obrolan baru dimulai, kamu ditanya apakah obrolan itu disimpan di sana. Kalau kamu jawab ya, catatannya ditulis seiring obrolan berjalan.
- Kalau kamu memakai Obsidian, kamu bisa menghubungkan vault milikmu, dan kedua program memakai catatan yang sama. Kamu juga bisa menyalin catatanmu ke sini.
- Petanya punya tiga tampilan. Pada tampilan cincin, catatan yang baru berubah berada dekat otak di tengah; pada tampilan kelompok, folder berbentuk balon; pada tampilan bidang, garis menunjukkan tautan antarcatatan.
- Agen membaca catatanmu hanya kalau kamu izinkan. Menulis memerlukan izin terpisah dan ditanyakan untuk tiap catatan.
- Catatan yang dihapus dan ditimpa tetap ada di tempat sampah. Semuanya baru hilang saat kamu mengosongkannya.

## Ponsel

![Daftar obrolan di aplikasi Android dan tugas yang menunggu persetujuan](../images/phone.png)

Dengan aplikasi Android, kamu bisa melanjutkan obrolan dari ponsel saat meninggalkan meja. Ponsel terhubung langsung ke komputer di jaringan yang sama, tanpa server di tengahnya. Komputer harus menyala, dan tidak ada koneksi dari luar rumah. Untuk menghubungkan, buka Pengaturan → Ponsel dan pemasangan di komputer, pindai kodenya dengan ponsel, lalu konfirmasi setelah kedua layar menampilkan kode verifikasi yang sama.

- Kamu membaca obrolan, menulis ke agen, dan memulai obrolan baru. Agen dan model sebuah obrolan juga bisa kamu ganti.
- Kamu menjawab permintaan izin. Saat kamu menyetujui, ponsel meminta sidik jari atau kunci layar.
- Statistik disimpan per hari. Ketuk satu hari untuk melihat jam, model, dan obrolannya.
- Saat aplikasi berada di latar belakang, notifikasi memberi tahu bahwa agen sudah selesai atau menunggu jawabanmu. Isi tulisannya tidak pernah ditampilkan.
- Kamu membaca catatan vault di ponsel, atau menyalinnya ke folder pilihanmu. Catatan yang kamu ubah di ponsel tidak ditimpa.
- Kamu bisa menulis pesan dengan mikrofon, membuka halaman bantuan, dan memperbarui aplikasi dari dalam aplikasi itu sendiri.

### Agen juga memakai ponselmu

Bagian ini tidak ada di berkas aplikasi pada halaman rilis, karena banyak ponsel menolak aplikasi dari luar toko yang meminta layanan aksesibilitas Android. Kalau kamu menginginkannya, bangun sendiri aplikasinya dari kode sumber dengan `PHOENIX_HANDS=1`.

Bilang “open the settings on my phone and see how much battery is left” (buka pengaturan di ponselku dan lihat sisa baterainya), lalu agen membuka aplikasinya, membaca isi layar, mengetuk, menggulir, dan mengetik. Setiap langkah kamu lihat di obrolan di komputer. Untuk ini diperlukan tiga izin terpisah: hak akses ponsel di komputer, sakelar di aplikasi, dan pengaturan aksesibilitas Android. Ketiganya awalnya mati.

- Ia bertanya dulu sebelum mengirim, membeli, atau menghapus apa pun, dan sebelum mengetuk apa pun di pengaturan ponsel.
- Ia tidak mengetik di kolom kata sandi. Ia tidak menyentuh aplikasi Phoenix sendiri maupun dialog izin Android.
- Saat ponsel terkunci, ia tidak melakukan apa-apa.

Ponsel yang baru dipasangkan hanya membaca obrolan yang kamu pilih untuk ditampilkan di ponsel. Izin menulis dan menyetujui kamu berikan di komputer. Pekerjaan yang dimulai dari ponsel berjalan dalam mode ketat, artinya agen bertanya sebelum setiap perintah.

Kamu juga bisa menulis dari bot Telegram milikmu tanpa memasang aplikasinya. Cara ini awalnya mati, pesannya melewati server Telegram, dan izin tetap diberikan di komputer.

## Otomasi

![Daftar tugas terjadwal: waktu, hasil terakhir, dan sakelarnya](../images/routines.png)

- **Tugas terjadwal:** Agen mengerjakan sesuatu sendiri pada waktu atau selang yang kamu tentukan. Kamu memberi tugas itu hanya izin yang diperlukannya. Permintaan di luar aturannya menunggumu atau ditolak. Pemakaiannya bisa kamu beri batas atas.
- **Pemicu:** Tugas dimulai saat permintaan web bertanda tangan (webhook) masuk, atau saat pull request atau issue dibuka di repositori GitHub pilihanmu.
- **Hook:** Perintah yang sudah kamu setujui dijalankan saat agen menulis berkas, saat satu giliran selesai, atau saat agen sebuah obrolan ditutup. Kalau perintahnya berubah, ia perlu disetujui lagi.
- **Resep dan kumpulan:** Resep adalah berkas yang menjabarkan pekerjaan langkah demi langkah dan menjalankan pekerjaan yang sama lagi dengan nilai lain. Kamu menyetujui langkahnya satu per satu lebih dulu. Kumpulan menjalankan satu resep untuk tiap nilai yang kamu berikan, satu demi satu, dan menyimpan laporannya.
- **Instruksi tetap:** Agen diingatkan akan instruksi ini di setiap giliran dalam proyek sampai masa berlakunya habis.
- **Pemberitahuan selesai:** Setelah tiap kali berjalan, pesan singkat dikirim ke alamat yang kamu berikan. Tulisanmu tidak ikut dikirim.

Tugas baru, pemicu, dan pemberitahuan selesai awalnya mati. Phoenix harus terbuka agar tugas bisa berjalan; jadwal yang terlewat disusul paling banyak sekali.

## Alat pengembang

- **Terminal:** Terbuka di samping obrolan. Agen tidak bisa melihatnya; baris yang kamu pilih bisa kamu tambahkan ke pesan.
- **Pratinjau:** Halaman yang sedang kamu buat terbuka di samping obrolan. Kamu memilih elemen atau menggambar di atas halaman, lalu menulis apa yang perlu diubah.
- **Diff:** Menampilkan baris yang berubah. Kamu mengomentari sebuah baris dan mengirimnya ke agen. Pola yang tampak berisiko ditandai.
- **Salinan kerja terpisah (worktree):** Setiap tugas agen bisa berjalan di salinan proyek pada branch-nya sendiri.
- **Titik pemeriksaan:** Di folder dengan repositori git, rekaman dibuat setelah setiap pesan. Berkas bisa kamu kembalikan ke titik itu.
- **Browser agen:** Agen mengunjungi situs yang kamu izinkan di browser terpisah yang dimulai dalam keadaan kosong. Ia bisa mengisi formulir login dengan persetujuanmu dan tanpa melihat kata sandimu. Fitur ini awalnya mati.
- **MCP:** Model Context Protocol adalah cara umum untuk memberi agen alat dari luar. Kamu menambahkan server, mengimpor yang sudah kamu punya, atau menghubungkan akunmu di suatu layanan.
- **Keterampilan:** Keterampilan adalah teks yang memberi tahu agen cara mengerjakan jenis pekerjaan tertentu. Kamu menyalakan yang sudah tersedia, menulis sendiri, atau mencari di GitHub.
- **Blender, Unity, dan Unreal Engine:** Jika salah satu program ini ada di komputermu, Phoenix mengaktifkan skill-nya sendiri. Agen membuat model, adegan, atau kode di latar belakang, atau, kalau kamu mau, di program yang terbuka sambil kamu lihat. Ia meminta izin sebelum menjalankan perintah seperti biasa. Skill itu bisa kamu hapus kapan saja. Bagian Blender sudah dicoba dengan paket Python Blender 5.3. Bagian Unity dan Unreal Engine ditulis menurut dokumentasi pembuatnya dan belum dicoba di program aslinya.
- **Plugin:** Plugin dipasang dari folder di komputermu dan berjalan sebagai program terpisah. [Panduan plugin](../plugins.md) menjelaskan cara membuatnya.
- **API lokal dan tab browser:** Skrip milikmu bisa membaca obrolan, tetapi tidak bisa memulai pekerjaan atau memberi persetujuan. Phoenix juga bisa kamu pakai di tab browser pada komputer yang sama. Keduanya awalnya mati.

## Tampilan dan pintasan

![Halaman Keamanan dan izin di jendela pengaturan](../images/settings.png)

Antarmukanya tersedia dalam sepuluh bahasa: Turki, Inggris, Jerman, Prancis, Indonesia, Jepang, Korea, Portugis Brasil, Rusia, dan Tionghoa. Temanya bisa Phoenix, gelap, terang, atau mengikuti sistem. Ukuran teks, kepadatan, dan gerakan juga bisa diatur.

Pintasan yang paling sering dipakai: `Ctrl+N` obrolan baru, `Ctrl+K` cari obrolan, `Ctrl+Shift+P` palet perintah, `Ctrl+Shift+K` ruang kendali, `Ctrl+Shift+T` terminal. Semuanya bisa kamu ubah di Pengaturan → Pintasan.

## Privasi

Phoenix tidak mengirim data penggunaan maupun laporan kerusakan. Tidak ada server Phoenix yang mengumpulkan datamu. Inilah yang keluar dari komputermu:

| Apa | Ke mana perginya |
|---|---|
| Pesanmu, lampiran, dan yang dibaca agen | Ke layanan agen yang kamu pilih: Anthropic, OpenAI, atau Google |
| Yang kamu tulis ke model lokal | Tidak keluar dari komputer |
| Yang kamu ucapkan di komputer | Ucapan diubah menjadi teks di komputer dan rekamannya tidak disimpan; teksnya dikirim ke agen seperti pesan biasa |
| Yang kamu diktekan di ponsel | Ke pengenalan suara milik ponsel; kalau bahasanya tidak terpasang di ponsel, suaranya dikirim ke layanan suara ponsel (Google di sebagian besar ponsel) |
| Gambar program yang sedang dipakai | Ke model agen, kalau pemakaian komputer dinyalakan |
| Tulisan di layar ponselmu | Ke model agen, kalau kamu mengizinkan agen memakai ponsel |
| Cuaca | Nama dan posisi tempat serta harinya dikirim ke open-meteo.com saat kamu bertanya lewat suara |
| Pemeriksaan versi baru | Ke github.com; tidak ada data tentangmu yang dikirim, dan bisa dimatikan di komputer |
| Unduhan model suara | Ke huggingface.co, saat kamu memintanya |
| Pengiriman cadangan | Ke repositori git yang kamu isikan, hanya dalam bentuk terenkripsi; awalnya mati |
| Pencarian keterampilan, dan pemicu GitHub | Kata yang kamu cari atau nama repositori yang kamu pantau dikirim ke github.com |
| Telegram | Yang kamu dan botmu tulis melewati server Telegram; awalnya mati |
| Status Discord | Bahwa kamu memakai Phoenix dan berapa agen yang bekerja; awalnya mati |
| Aplikasi ponsel | Langsung ke komputermu di jaringan yang sama, terenkripsi dari ujung ke ujung |

Server MCP dan plugin yang kamu tambahkan bisa terhubung ke alamatnya sendiri. Phoenix tidak bisa memeriksa ke mana mereka terhubung. Pengaturan, aturan, dan obrolanmu bisa kamu cadangkan secara terenkripsi ke folder pilihanmu. Kalau mau, setiap cadangan juga dikirim ke repositori git milikmu. Semua obrolanmu juga bisa kamu tulis keluar sekaligus, sebagai berkas Markdown atau teks biasa. Vault tidak ikut dalam cadangan; ia tetap di foldernya sendiri.

## Pemasangan

Berkas pemasang ada di [halaman rilis](../../../../releases): paket besar sudah berisi model suara (sekitar 1,2 GB), sedangkan pada paket kecil modelnya kamu unduh dari dalam program kapan saja. Pasang salah satu paket di Windows 10 atau 11, dan berkas aplikasinya di ponsel dengan Android 9 atau yang lebih baru. Kalau kartu grafismu mendukung, kamu bisa mengunduh satu model lagi sebesar 1,9 GB di pengaturan; Phoenix lalu mendengarmu lebih cepat dan lebih jarang salah.

Phoenix tidak memasang program agen sendiri. Setelah pemasangan:

1. Pasang program agen yang akan kamu pakai dari halamannya sendiri: [Claude Code](https://code.claude.com/docs/en/setup), [Codex CLI](https://developers.openai.com/codex/cli), atau [Antigravity CLI](https://antigravity.google/download). Untuk model lokal, server seperti Ollama sudah cukup.
2. Buka Phoenix dan hubungkan agennya. Kamu masuk ke akun di layar milik agen; Phoenix tidak melihat kata sandimu.
3. Tulis pesan pertamamu. Untuk bicara, nyalakan “Dengarkan saat dipanggil ‘Phoenix’” di Pengaturan → Jendela pulau.

Paket untuk macOS dan Linux belum ada. Fitur bicara dan pemakaian komputer tidak berfungsi di kedua sistem ini. Phoenix memeriksa sendiri apakah ada versi baru. Ia tidak memasangnya sebelum kamu memilih “Perbarui”, dan tidak pernah memasang berkas yang tanda tangannya tidak terverifikasi.

## Membangun dari kode sumber

Yang kamu perlukan:

- Rust 1.99. Versinya ditetapkan oleh `rust-toolchain.toml`.
- Node 24.
- Kompiler C dan C++. OpenSSL dan whisper.cpp dibangun dari kode sumber, jadi build pertama makan waktu lama.
- Di Windows, Strawberry Perl. Perl bawaan Git tidak bisa membangun OpenSSL. Sebelum membangun, tunjukkan lokasinya di PowerShell: `$env:OPENSSL_SRC_PERL = "C:/Strawberry/perl/bin/perl.exe"`.
- Di Linux, `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev`, `librsvg2-dev`, dan `libxdo-dev`.

Di folder utama repositori:

```sh
cd apps/desktop
npm ci --ignore-scripts
cd ../..
node tools/installer.mjs
```

Paketnya ditulis ke `apps/desktop/src-tauri/target/release/bundle`. Di Windows, build pertama mengunduh alat pemasang NSIS dari github.com.

Untuk pengujian, jalankan `cargo test --workspace --locked` di folder utama, serta `npm run typecheck`, `npm run lint`, dan `npm test` di folder `apps/desktop`. Kode sumber aplikasi ponsel ada di folder `apps/mobile`.

## Pertanyaan yang sering diajukan

- **Apakah Phoenix berbayar?** Tidak. Untuk Claude, Codex, dan Gemini kamu perlu akun sendiri, dan harga serta batas layanan tersebut berlaku. Model lokal tidak memerlukan akun.
- **Apakah ia melihat kata sandi akunku?** Tidak. Kamu masuk di layar milik agen. Phoenix tidak melihat maupun menyimpan data loginmu.
- **Apakah mikrofonnya selalu menyala?** Fitur bicara awalnya mati. Kalau kamu menyalakannya, mikrofon tetap aktif dan menunggu kata “Phoenix”. Suaranya diproses di komputermu dan rekamannya tidak disimpan. Tombol di pulau bisa mematikannya kapan saja.
- **Bahasa apa yang bisa aku ucapkan?** Kamu bisa bicara dengan Phoenix dan lewat mikrofon di kotak pesan dalam sepuluh bahasa antarmuka. Kebanyakan hal yang langsung dikerjakan, seperti pengingat, cuaca, dan menggulir halaman, ada dalam bahasa Turki dan Inggris; dalam bahasa lain agen yang mengerjakannya.
- **Apakah bisa dipakai tanpa internet?** Mengobrol dengan model lokal bisa tanpa internet. Model suara juga tidak memerlukan internet setelah diunduh. Claude, Codex, dan Gemini memerlukannya.
- **Bisakah aku terhubung dari ponsel saat di luar rumah?** Tidak. Ponsel dan komputer harus berada di jaringan yang sama.
- **Bagaimana kalau agen merusak sesuatu?** Di folder dengan repositori git, kamu bisa kembali ke titik pemeriksaan. Berkas rahasia seperti `.env` tidak masuk ke titik pemeriksaan. Di folder tanpa repositori git, titik pemeriksaan tidak dibuat.

## Lisensi dan pemberitahuan

Phoenix gratis dan kode sumbernya terbuka, di bawah [Apache License 2.0](../../LICENSE). Kamu boleh memakai, mengubah, dan meneruskannya. Nama dan logo Phoenix tidak termasuk dalam lisensi itu.

Phoenix adalah proyek independen. Ia bekerja dengan Claude Code, Codex, dan Gemini, dan tidak berafiliasi dengan Anthropic, OpenAI, atau Google. Nama dan logo adalah milik pemiliknya masing-masing.

- Ucapan diubah menjadi teks oleh [Whisper](https://github.com/openai/whisper), yang berjalan dengan [whisper.cpp](https://github.com/ggml-org/whisper.cpp).
- Suara Phoenix dibuat oleh [Supertonic](https://github.com/supertone-inc/supertonic) dan, untuk suara perempuan bahasa Turki, oleh [EMA Lightning](https://huggingface.co/canberkkkkkk/ema-lightning). Suara-suara ini dibuat oleh AI dan tidak boleh disajikan sebagai suara orang sungguhan. Suara Tionghoa dibuat oleh [MeloTTS](https://github.com/myshell-ai/MeloTTS).
- Data cuaca disediakan oleh [Open-Meteo.com](https://open-meteo.com/).

Kode yang diambil dari proyek lain beserta lisensinya tercantum di [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md). Lisensi model suara ada di folder [licenses](../../licenses).
