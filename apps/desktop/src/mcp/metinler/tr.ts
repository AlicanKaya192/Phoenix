export const tr = {
  sunucular: "Sunucular",
  ozet: (n: number, acik: number) => `${n} sunucu · ${acik} açık`,
  iceAktar: "İçe aktar",
  sunucuEkle: "Sunucu ekle",
  sutunSunucu: "Sunucu",
  sutunDurum: "Durum",
  sutunDeneme: "Son deneme",
  sutunEylem: "Dene, aç ya da kapat",
  onayli: "onaylı",
  onaysiz: "onaysız",
  denenmedi: "denenmedi",
  denenemez: "denenemez",
  cevapYok: (zaman: string) => `cevap yok · ${zaman}`,
  aracSayisi: (n: number, zaman: string) => `${n} araç · ${zaman}`,
  dene: "Dene",
  deneAdi: (ad: string) => `${ad}: dene`,
  duzenleAdi: (ad: string) => `${ad}: düzenle`,
  degisti: "Komut değişti. Yeniden onaylanana kadar çalışmaz.",
  inceleVeOnayla: "İncele ve onayla",
  degerYok: (adlar: string) => `Değeri girilmemiş: ${adlar}. Girilene kadar açılmaz.`,
  degeriGir: "Değeri gir",
  bos: "Henüz sunucu yok",
  bosAciklama:
    "Ekleyene ya da içe aktarana kadar hiçbir şey çalışmaz ve hiçbir ayar dosyası okunmaz.",

  neredeDurur: "Nereye yazılır",
  tanimlar: "Sunucu listesi",
  tanimlarAciklama: "Phoenix'in şifreli kaydında. CLI'ların kendi ayar dosyalarına dokunulmaz.",
  sirlar: "Ortam değişkenindeki sırlar",
  sirlarAciklama: "Anahtarlıkta durur; ekranda maskeli, kayda yazılmaz.",
  herZamanAcik: "her zaman açık",
  not: "Sunucuların bütün araç çağrıları izin kurallarından geçer. Ajanlar sunucu tanımlarına yazamaz; komut, parametre ya da değişken adı değişirse sunucu onaysız duruma düşer.",
  sonrakiOturum:
    "Listedeki değişiklik yeni başlayan oturumlarda geçerlidir; çalışan oturumlar etkilenmez.",
  yalnizClaude:
    "Sunucular yalnızca Claude Code oturumlarına verilir. Codex'e verilemiyor: Codex'in sunucu araçlarını çalıştırmadan önce Phoenix'e sorduğu doğrulanamadı.",

  duzenleBaslik: (ad: string) => `${ad} sunucusunu düzenle`,
  ad: "Ad",
  ajan: "Ajan",
  codexVerilemiyor: "Codex'e verilemiyor",
  komutYaDaAdres: "Komut ya da adres",
  komutYardimi:
    "Komut kabuktan geçmez: ~, $ ve | olduğu gibi gider. Boşluklu parametreyi tırnak içine al.",
  degiskenler: "Ortam değişkenleri",
  basliklar: "Başlıklar",
  degiskenAdi: (sira: number) => `${sira}. değişkenin adı`,
  degiskenDegeri: (sira: number) => `${sira}. değişkenin değeri`,
  kayitliDeger: "kayıtlı, değiştirmek için yaz",
  degiskenEkle: "Değişken ekle",
  baslikEkle: "Başlık ekle",
  degiskeniCikar: (sira: number) => `${sira}. değişkeni çıkar`,
  degerYardimi:
    "Değerler bilgisayarın anahtarlığına yazılır. Kaydettikten sonra burada da görünmez.",
  tirnakAcik: "Tırnak kapatılmamış.",
  onayDusecek: "Kaydedince onay düşer ve sunucu kapanır; açarken yeni hâline yeniden bakarsın.",
  ekle: "Ekle",
  kaydet: "Kaydet",
  kaldir: "Kaldır",
  kaldirOnay: "Değerleriyle birlikte kaldır",
  iptal: "İptal",
  kapat: "Kapat",

  onayBasligi: (ad: string) => `${ad} açılsın mı?`,
  onayKomut:
    "Açık kaldığı sürece yeni Claude Code oturumlarında bu komut, bu bilgisayarda ve senin hesabınla çalışır:",
  onayAdres: "Açık kaldığı sürece yeni Claude Code oturumları bu adrese bağlanır:",
  onayRiskKomut:
    "Çalışan program senin dosyalarına ve ağa erişebilir. Phoenix araç çağrılarını sorar, programın kendisini denetleyemez.",
  onayRiskAdres: "Ajanın araçlara verdiği metin bu adrese gider.",
  ortam: "Değişkenler",
  gonderilenBasliklar: "Başlıklar",
  anahtarliktan: "değeri anahtarlıktan",
  onaylaVeAc: "Onayla ve aç",

  deneBasligi: (ad: string) => `${ad} sunucusunu dene`,
  deneMetni: "Bu komut şimdi bu bilgisayarda, senin hesabınla çalışacak:",
  deneRiski:
    "Sunucu çalışırken senin dosyalarına ve ağa erişebilir. Araç listesi alınınca süreç kapatılır.",
  calistir: "Çalıştır",
  calisiyor: "Çalışıyor…",
  araclar: (n: number) => `${n} araç`,
  dahasiVar: "Listenin devamı var; yalnızca başı gösteriliyor.",
  aracYok: "Sunucu cevap verdi ama hiç araç sunmuyor.",
  aracNotu: "Ad ve açıklamaları sunucu yazdı.",

  iceAktarBasligi: "Sunucuları içe aktar",
  okunuyor: "Dosyalar okunuyor…",
  dosyaYok: "Dosya yok.",
  dosyaOkunamadi: "Dosya okunamadı.",
  dosyadaSunucuYok: "Dosyada sunucu yok.",
  zatenEkli: "zaten ekli",
  okunamayanTanim:
    "Phoenix'in desteklemediği bir ayar kullanıyor ($NAME, sse ya da oturum açma gibi).",
  aktarinca: "İçe aktarınca",
  aktarmaKurallari: [
    "Sunucu kapalı ve onaysız gelir",
    "Çalışmadan önce tam komutu gösterilir",
    "Değişken değerleri anahtarlığa kopyalanır",
    "Kaynak dosyalar değişmez",
  ],
  aktar: (n: number) => `İçe aktar (${n})`,

  acilamadi: (adlar: string) =>
    `Açılamayan MCP sunucusu: ${adlar}. Oturum bu sunucunun araçları olmadan sürüyor.`,
  denetim: (n: number) => (n === 0 ? "Açık MCP sunucusu yok" : `${n} MCP sunucusu açık`),
  ret: {
    unknown: "Bu sunucu artık listede yok.",
    name_invalid:
      "Ad en çok 32 karakter olabilir; İngilizce harf, rakam, tire ve tek alt çizgi içerebilir.",
    name_reserved: "Bu ad ayrılmış. “phoenix” ile başlamayan başka bir ad seç.",
    name_taken: "Bu adda bir sunucu zaten var.",
    command_missing: "Komut ya da adres yaz.",
    command_not_absolute:
      "Program ya yalnızca adıyla (npx gibi) ya da tam yoluyla yazılır. Klasöre göreli yol, projedeki başka bir programı çalıştırabilir.",
    text_invalid: "Komut çok uzun ya da içinde satır sonu veya görünmeyen bir karakter var.",
    secret_in_text:
      "Komutun ya da adresin içinde parola veya anahtar var gibi görünüyor. Orada herkes görebilir; değeri değişken olarak gir.",
    address_not_allowed:
      "Yalnızca https:// ya da http://127.0.0.1 ile başlayan adresler eklenebilir. Adreste kullanıcı adı ve parola olamaz.",
    not_what_was_seen: "Sunucu sen bakarken değişti. Yeni hâline bakıp yeniden dene.",
    vault_failed: "Bilgisayarın anahtarlığı değeri almadı ya da vermedi.",
  },
  retAdli: {
    variable_invalid: (ad: string) => `“${ad}” değişken ya da başlık adı olarak kullanılamaz.`,
    variable_repeated: (ad: string) => `“${ad}” iki kez yazılmış.`,
    value_invalid: (ad: string) =>
      `“${ad}” değeri çok uzun ya da kullanılamayan bir karakter içeriyor.`,
    value_missing: (ad: string) => `“${ad}” değeri girilmemiş. Sunucu bu değer olmadan açılmaz.`,
  },
  deneme: {
    program_not_found: "Program bulunamadı. Kurulu olduğundan ve adının doğru olduğundan emin ol.",
    argument_not_safe: (parametre: string) =>
      `Bu program bir Windows betiği (.cmd ya da .bat); “${parametre}” parametresi ona güvenle verilemiyor. Çalıştırılmadı.`,
    not_started: "Sunucu başlatılamadı.",
    ended: (kod: number | null) =>
      kod === null
        ? "Sunucu cevap vermeden kapandı."
        : `Sunucu cevap vermeden kapandı (çıkış kodu ${kod}).`,
    timed_out: "Sunucu bir dakika içinde cevap vermedi ve kapatıldı.",
    too_much_output: "Sunucu çok fazla çıktı yazdı ve kapatıldı.",
    not_understood: "Gelen cevap bir MCP sunucusunun cevabı değil.",
    address_not_tried: "Adresteki sunucular buradan denenemiyor.",
  },
};

export type McpMetinleri = typeof tr;
