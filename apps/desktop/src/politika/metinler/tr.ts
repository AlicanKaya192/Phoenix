import type { PolicyProblem } from "../../protokol/uretilen/PolicyProblem";

const sorunlar: Record<PolicyProblem, string> = {
  place_unknown: "dosyanın yeri sistemden öğrenilemedi",
  not_a_file: "burada dosya değil, klasör ya da bağlantı var",
  too_large: "dosya çok büyük",
  unreadable: "sistem dosyanın okunmasına izin vermedi",
  not_text: "dosya UTF-8 metin değil",
  syntax: "JSON yazımı hatalı",
  version_unknown: "sürüm numarası yok ya da tanınmıyor",
  key_unknown: "tanınmayan anahtar",
  key_repeated: "aynı anahtar iki kez yazılmış",
  value_unknown: "tanınmayan değer",
};

/** What the policy file of the computer locks, and why. */
export const tr = {
  etkin: "Politika dosyası etkin",
  etkinAciklama: "Kilitli ayarlar arayüzden, ajandan ve telefondan gevşetilemez.",
  okunamadi: "Politika dosyası okunamadı",
  okunamadiAciklama:
    "Phoenix en sıkı varsayılanla açıldı. Dosya düzelene kadar bu ayarlar kilitli.",
  yenidenOku: "Yeniden oku",
  satir: (sayi: number) => `satır ${sayi}`,
  sorunlar,

  enSiki: "En sıkı varsayılan.",
  enYuksekMod: (ad: string) => `Politika en yüksek modu "${ad}" ile sınırlar.`,
  enCok: (ad: string) => `Politika en çok "${ad}" seçimine izin verir.`,
  izinVermez: (ad: string) => `Politika "${ad}" seçeneğine izin vermez.`,
  yalnizBunlar: "Politika yalnızca bu sağlayıcılara izin verir.",
  hicbiri: "Politika hiçbir sağlayıcıya izin vermez.",
  kapatir: {
    mcp: "Politika MCP sunucularını kapatır.",
    tasima: "Politika bir sohbetin başka ajanla sürmesine izin vermiyor.",
    vault: "Politika vault'u ajanlara kapatır.",
    kayit: "Politika izin kaydetmeyi kapatır.",
    yerel: "Politika yerel modellere izin vermez.",
    uzak: "Politika uzak erişimi kapatır.",
    tetikleyici: "Politika tetikleyicileri kapatır.",
    rutin: "Politika rutinleri kapatır.",
    eklenti: "Politika eklentileri kapatır.",
    bilgisayar: "Politika bilgisayarı kullanmayı kapatır.",
  },
  izinVerir: "Politika izin verir.",
  izinVerirMcp: "Politika izin verir; yalnızca onaylı sunucular çalışır.",

  izinliSaglayicilar: "İzinli sağlayıcılar",
  yuzeyler: "Politikanın kapsadığı yüzeyler",
  uzakErisim: "Uzak erişim",
  rutinler: "Rutinler",
  sohbetTasima: "Sohbeti başka ajanla sürdürme",
  vaultAjanlara: "Vault'un ajanlara açılması",
  not: "Politikayı yalnızca dosyayı düzenleyen değiştirebilir. Phoenix bu dosyaya yazmaz ve ajanların onu anan çağrılarını reddeder.",

  ajanDurumu: "politika izin vermiyor",
  ajanBaslik: (urun: string) => `${urun} kullanılamaz`,
  ajanAciklama: "Bu bilgisayarın politika dosyası bu sağlayıcıya izin vermiyor.",
  reddedildi: "Bu bilgisayarın politika dosyası buna izin vermiyor.",

  denetim: {
    yok: "Politika dosyası yok",
    yokAyrinti: "ayarları yalnızca sen belirliyorsun",
    etkinAyrinti: "ayarların üst sınırını belirliyor",
    bozukAyrinti: "en sıkı varsayılan geçerli",
    korunuyor: "Politika dosyasını bu hesap değiştiremiyor",
    korunmuyor: "Politika dosyasını bu hesap değiştirebiliyor",
    korunmuyorAyrinti:
      "ajanlar da bu hesapla çalışır; Phoenix gizlenmiş bir yolu göremez, dosyayı asıl koruyan işletim sisteminin iznidir",
    bakilamadi: "Politika dosyasının işletim sistemi iznine bakılamadı",
  },
};

export type PolitikaMetinleri = typeof tr;
