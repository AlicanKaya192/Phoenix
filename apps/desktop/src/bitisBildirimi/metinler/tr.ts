/** The texts of the message after each run; Turkish is the source language. */
export const tr = {
  baslik: "Bitiş bildirimi",
  ayar: "Koşu bitince bir adrese haber ver",
  aciklama:
    "Her koşudan sonra verdiğin adrese küçük bir bildirim gider; telefon bildirimi ya da ev otomasyonu gibi kendi servisin için.",
  adresYok: "Önce bir adres kaydet.",
  adres: "Adres",
  adresAciklama: "Bildirimin gideceği adres. Yalnızca https.",
  yer: "https://ornek.example/phoenix",
  kaydet: "Kaydet",
  degistir: "Değiştir",
  vazgec: "Vazgeç",
  kaldir: "Kaldır",
  gonderilen: "Gönderilen",
  not: "Yazılanlar gönderilmez. Yönlendirme izlenmez, iç ağ adresleri reddedilir. Adres işletim sisteminin anahtarlığında durur ve yeniden gösterilmez.",
  dene: "Deneme gönder",
  degismedi: "Bitiş bildirimi değişmedi",
  okunamadi: "Bitiş bildirimi okunamadı",
  politika: "Politika bitiş bildirimini kapatır.",
  sonuclar: {
    delivered: "ulaştı",
    redirected: "sunucu başka bir adrese yönlendirdi, izlenmedi",
    not_found: "adres bulunamadı",
    inner_network: "adres iç ağa çıkıyor, gönderilmedi",
    unreachable: "cevap gelmedi",
    address_lost: "adres anahtarlıktan okunamadı; yeniden kaydet",
  },
  kabulEdilmedi: (kod: number) => `sunucu kabul etmedi (HTTP ${kod})`,
  son: (sonuc: string, zaman: string) => `Son bildirim: ${sonuc} · ${zaman}`,
  sorun: {
    locked_by_policy: "Bu bilgisayarın politika dosyası buna izin vermiyor.",
    vault_failed: "İşletim sisteminin anahtarlığı cevap vermedi.",
    no_address: "Önce bir adres kaydet.",
    not_https: "Adres https:// ile başlamalı.",
    not_understood: "Bu bir web adresi değil ya da içinde izin verilmeyen bir karakter var.",
    inner_network:
      "Bu adres iç ağa ya da bu bilgisayara ait. Yalnızca internetteki adresler kabul edilir.",
  },
};

export type BitisMetinleri = typeof tr;
