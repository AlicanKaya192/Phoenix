/** The texts of running an agent in a container; Turkish is the source language. */
export const tr = {
  baslik: "Kapsayıcıda çalıştırma",
  ayar: "Ajanı kapsayıcıda çalıştır",
  aciklama:
    "Yeni sohbetlerin ajanı kendi Docker kapsayıcısında açılır ve proje klasörü dışındaki dosyalarını görmez. Eski sohbetler başladıkları yerde sürer.",
  motor: {
    missing: "Docker bu bilgisayarda bulunamadı. Docker'ı kurunca seçebilirsin.",
    not_running: "Docker kurulu ama çalışmıyor. Docker'ı aç, sonra yeniden denetle.",
    windows_containers:
      "Docker şu an Windows kapsayıcılarına ayarlı. Docker'ın menüsünden Linux kapsayıcılarına geç.",
  },
  yenidenDenetle: "Yeniden denetle",
  uyari:
    "Kapsayıcı tam yalıtım değildir: çekirdeğini öteki kapsayıcılarla paylaşır. Ajan proje klasörüne yazabilir ve izin verdiğin adreslere çıkabilir.",
  imaj: {
    missing: "Kapsayıcısı hazır değil. Docker yaklaşık 1 GB indirir.",
    building: "Hazırlanıyor, birkaç dakika sürebilir.",
    failed: "Hazırlanamadı.",
    ready: "Kapsayıcısı hazır.",
  },
  hazirla: "Hazırla",
  yenidenDene: "Yeniden dene",
  hazirlaniyor: "Hazırlanıyor…",
  giris: (ajan: string) => `${ajan} modeline nasıl ulaşsın`,
  girisYollari: { key: "API anahtarı", own: "Kendi girişi" },
  girisAciklama: {
    key: "Anahtar kapsayıcıya girmez, Phoenix onu her isteğe dışarıda ekler. Kullandığın kadar ödersin.",
    own: "Aboneliğinle kapsayıcının içinde bir kez giriş yaparsın. Giriş kapsayıcıda durur; oradaki ajan onu okuyabilir.",
  },
  anahtar: "API anahtarı",
  anahtarVar: "Anahtar kayıtlı. İşletim sisteminin anahtarlığında durur.",
  anahtarYok: "Anahtar yok; girmeden ajan başlamaz.",
  kaydet: "Kaydet",
  kaldir: "Kaldır",
  girisYap: "Terminalde giriş yap",
  girisDurumu: {
    var: "Kapsayıcıda giriş yapılmış.",
    yok: "Kapsayıcıda giriş yapılmamış.",
    bilinmiyor: "Giriş durumu kapsayıcı hazır olunca görünür.",
  },
  cikis: "Kapsayıcının çıkabildiği adresler",
  cikisBos:
    "Liste boş: ajan yalnızca modeline ulaşır. Web araması, sayfa okuma ve paket indirme kapalıdır.",
  cikisDolu:
    "Ajan modelinin yanında yalnızca bu adreslere çıkar. Modelin kendi web araması bu listeyle sınırlanmaz.",
  adres: "Adres",
  adresIpucu: "örnek: pypi.org",
  ekle: "Ekle",
  adresiKaldir: (adres: string) => `Kaldır: ${adres}`,
  neler:
    "Git kancaları ve ayarı ile .claude, .codex ve .gemini klasörleri kapsayıcıda yalnızca okunur. Kapsayıcıdaki ajan bilgisayarını, tarayıcını ve MCP sunucularını kullanamaz. Gemini ve eklenti ajanları kapsayıcıda çalışmaz.",
  temizle: "Kapsayıcı dosyalarını sil",
  temizleAciklama:
    "Hazırlanan kapsayıcıları, içlerindeki girişleri ve orada başlayan sohbetlerin ajan geçmişini siler.",
  sil: "Sil",
  temizlensinMi: "Kapsayıcı dosyaları silinsin mi?",
  temizleNe:
    "Orada başlayan sohbetler Phoenix'te okunur kalır ama ajan kaldığı yerden süremez. Bu geri alınamaz.",
  vazgec: "Vazgeç",
  okunamadi: "Kapsayıcı ayarı okunamadı",
  degismedi: "Kapsayıcı ayarı değişmedi",
  sorun: {
    bad_host: "Bu bir alan adı değil. Yalnızca adı yaz, örneğin pypi.org; IP adresi olmaz.",
    too_many_hosts: "Liste dolu. Önce kullanmadığın bir adresi kaldır.",
    bad_key: "Bu bir API anahtarına benzemiyor.",
    vault_failed: "İşletim sisteminin anahtarlığı cevap vermedi.",
    not_this_agent: "Bu ajan kapsayıcıda çalışmaz.",
    no_engine: "Docker çalışmıyor.",
    image_missing: "Önce kapsayıcıyı hazırla.",
    engine_failed:
      "Docker bunu yapamadı. Kapsayıcıyı kullanan açık bir sohbet varsa önce onu kapat.",
  },
  isaret: "Kapsayıcıda",
  isaretNotu: "Bu sohbetin ajanı bir Docker kapsayıcısında çalışıyor.",
  baslamadi: "Ajan kapsayıcıda başlayamadı",
  engel: {
    not_this_agent:
      "Bu ajan kapsayıcıda çalışmaz. Claude ya da Codex seç ya da Ayarlar → Güvenlik ve izinler'den kapsayıcıyı kapat.",
    no_engine:
      "Docker çalışmıyor. Docker'ı aç ya da Ayarlar → Güvenlik ve izinler'den kapsayıcıyı kapat.",
    image_missing: "Kapsayıcısı hazır değil. Ayarlar → Güvenlik ve izinler'den hazırla.",
    sign_in_missing:
      "Kapsayıcıdaki giriş eksik. Ayarlar → Güvenlik ve izinler'den anahtar ekle ya da giriş yap.",
    not_started: "Docker kapsayıcıyı açamadı. Docker'ın çalıştığından emin olup yeniden dene.",
  },
};

export type KapsayiciMetinleri = typeof tr;
