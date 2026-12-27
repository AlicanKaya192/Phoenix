import { yonelmeEki } from "../../dil/turkce";

/** The Turkish strings; every other language has the same keys. */
export const tr = {
  degisiklikler: "Değişiklikler",
  kapat: "Değişiklikleri kapat",
  farkiAc: "Farkı aç",
  toplam: (dosya: number, satir: string) => `${dosya} dosya · ${satir}`,
  tur: { added: "yeni", modified: "değişti", removed: "silindi", renamed: "taşındı" },
  okunuyor: "Değişiklikler okunuyor…",
  depoYok: "Bu klasör bir git deposu değil; değişiklikler gösterilemiyor.",
  okunamadi: "Değişiklikler okunamadı. Git kurulu ve klasör yerinde mi?",
  degisiklikYok: "Son kayıttan beri değişen dosya yok.",
  gizli: "Bu dosya anahtar ya da şifre içerebilir; içeriği gösterilmez.",
  ikili: "İkili dosya; satırları yok.",
  satirYok: "İçeriği değişmedi.",
  kisaltildi: "Fark çok uzun; bir bölümü gösterilmiyor.",
  satiraYorum: (no: number, silinmis: boolean) =>
    silinmis ? `Silinen ${no}. satıra yorum yaz` : `${no}. satıra yorum yaz`,
  satiraYaz: "Bu satıra yorum yaz",
  vazgec: "Vazgeç",
  ekle: "Yorumu ekle",
  sen: "Sen",
  duzenle: "Düzenle",
  sil: "Sil",
  yorumSayisi: (sayi: number) => (sayi === 0 ? "Yorum yok" : `${sayi} yorum`),
  yalnizcaYorumlar: "Ajana yalnızca senin yorumların gider; fark içeriği veri olarak kalır.",
  gonder: (ajan: string) => `Yorumları ${ajan}${yonelmeEki(ajan)} gönder`,
  gonderilemedi: "Yorumlar gönderilemedi; burada duruyorlar.",
  mesajBasligi: "Kullanıcı yorumu (değişen satırlara):",
  mesajSatiri: (dosya: string, no: number, silinmis: boolean) =>
    silinmis ? `${dosya}, silinen ${no}. satır:` : `${dosya}, ${no}. satır:`,
  riskli: {
    sayi: (sayi: number) => `${sayi} riskli kalıp`,
    baslik: "Riskli kalıp",
    satirNo: (no: number) => `satır ${no}`,
    kalip: "Kalıp",
    neden: "Neden",
    not: "Bu bir uyarıdır: kod değiştirilmedi, hiçbir şey engellenmedi.",
    yalnizcaUyari: "Yalnızca uyarı; kod değişmez.",
    ad: {
      nesne: "Güvenilmeyen veriden nesne yükleme",
      kabuk: "Kabuk komutu çalıştırma",
      kod: "Metni kod olarak çalıştırma",
      html: "Sayfaya işaretleme ekleme",
      sertifika: "Sertifika denetimini kapatma",
      sql: "Sorguya değer ekleme",
      indir: "İndirilen betiği çalıştırma",
    },
    nedenler: {
      nesne: "Veri dışarıdan değiştirilirse yüklenirken kod çalıştırabilir.",
      kabuk: "Komuta karışan bir değer kabukta başka bir komut çalıştırabilir.",
      kod: "Metne karışan her şey kod olarak çalışır.",
      html: "Metnin içindeki betik sayfada çalışabilir.",
      sertifika: "Araya giren biri bağlantıyı okuyup değiştirebilir.",
      sql: "Eklenen değer sorgunun kendisini değiştirebilir.",
      indir: "Betik okunmadan ve denetlenmeden çalışır.",
    },
  },
};

export type FarkMetinleri = typeof tr;
