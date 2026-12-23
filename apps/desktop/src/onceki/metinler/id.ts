import type { OncekiMetinleri } from "./tr";

export const id: OncekiMetinleri = {
  sordu: "Bertanya ke sesi sebelumnya",
  saltOkur: "hanya baca",
  bulunamadi: "Tidak ada sesi lain yang memuat kata-kata ini.",
  veri: "Teks dari sesi sebelumnya · data",
  maskelendi: (n) => `rahasia disamarkan: ${n}`,
  maske: "disamarkan",
  sen: "ditulis olehmu",
  arac: "bertanya ke sesi sebelumnya",
  ayar: "Agen boleh bertanya ke sesi sebelumnya",
  ayarAciklama:
    "Agen membaca potongan pendek dari sesi lain di proyek yang sama. Potongan itu dikirim ke penyedia agen yang bertanya, meskipun percakapannya dengan penyedia lain. Rahasia disamarkan.",
  denetim: "sesi sebelumnya terbuka",
};
