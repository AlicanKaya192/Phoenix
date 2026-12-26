/** The texts of the plugins; Turkish is the source language. */
export const tr = {
  baslik: "Kurulu eklentiler",
  ozet: (sayi: number, acik: number) => `${sayi} eklenti · ${acik} açık`,
  denetim: (sayi: number) => (sayi === 0 ? "Açık eklenti yok" : `${sayi} eklenti açık`),
  okunuyor: "Eklentiler okunuyor…",
  okunamadi: "Eklentiler okunamadı.",
  yenidenDene: "Yeniden dene",
  olmadi: "Phoenix bunu yapamadı. Yeniden dene.",
  mcpyeGit: "MCP sunucuları ve hesaplar",
  klasordenKur: "Klasörden kur",
  bos: "Kurulu eklenti yok",
  bosAciklama:
    "Eklenti, bilgisayarındaki bir klasörden kurulan küçük bir programdır: iş bitince bir şey yapar ya da ajanlara araç verir.",
  not: "Eklenti ayrı bir programdır, kodu Phoenix'in içinde çalışmaz. Araçlarını ajan çağırınca sana her zamanki gibi sorulur.",
  kaynak:
    "Eklenti yalnızca bu bilgisayardaki bir klasörden kurulur; Phoenix eklenti indirmez. Kurulan eklenti kapalı gelir.",
  dosya: "Tanım dosyası",
  ad: "Ad",
  surum: "Sürüm",
  yayimci: "Yazan",
  dosyaSayisi: "Dosya",
  dinler: "Dinleyici",
  arac: "Araçlar",
  yazan: (kim: string) => `Yazan: ${kim}`,
  secenekler: (ad: string) => `${ad}: seçenekler`,
  izinleriDegistir: "İzinleri değiştir",
  degerleriGir: "Değerleri gir",
  kaldir: "Kaldır",
  ajan: {
    /** Stands where another agent's name would. */
    ad: "Eklenti ajanı",
    urun: "Eklentilerin ajanları",
    baslik: "Ajan",
    sormayabilir: "sormadan yapabilir",
    aciklama:
      "Getirdiği ajan başkasının programıdır: sormadan dosya değiştirebilir ve komut çalıştırabilir. Phoenix yalnızca onun sorduklarını sana sorar, yaptıklarını sohbette gösterir.",
    kapali:
      "Bu sohbetin ajanını getiren eklenti kapalı ya da kaldırılmış. Eklentiyi açınca sohbet sürer.",
  },
  istekler: "İstedikleri",
  istek: {
    olay: (olaylar: string) => `Haber alır: ${olaylar}`,
    okur: "Sohbette yazılanları okumak",
    yazar: "Sohbetlere mesaj yazmak",
    arac: "Ajanlara araç vermek",
    ajan: "Kendi ajanını getirmek",
    site: (site: string) => `İnternet: ${site}`,
    deger: (ad: string) => `Değer: ${ad}`,
  },
  olaylar: {
    session_started: "sohbet başladı",
    turn_started: "ajan işe başladı",
    waiting_for_you: "senden cevap bekliyor",
    turn_finished: "iş bitti",
    turn_failed: "iş yarıda kaldı",
    session_ended: "sohbet kapandı",
  },
  izinYok: "izin vermedin",
  zorlanamaz: "denetlenemiyor",
  zorlanamazAciklama:
    "“Denetlenemiyor” yazan satır yalnızca eklentinin kendi sözüdür; Phoenix programın internette nereye bağlandığını göremez.",
  durum: {
    off: "kapalı",
    ready: "açık",
    running: "çalışıyor",
    ended: "durdu",
    not_started: "başlamadı",
    wrote_too_often: "durduruldu",
    changed: "dosyası değişti",
  },
  durumAciklama: {
    ended: (kod: number | null) =>
      kod === null
        ? "Program kendiliğinden kapandı."
        : `Program kendiliğinden kapandı (kod ${kod}).`,
    not_started: "Program başlatılamadı. Gereken program bu bilgisayarda kurulu olmayabilir.",
    wrote_too_often: "Bir saatte 60'tan çok mesaj yazdığı için durduruldu.",
    changed: (dosya: string) =>
      `“${dosya}” dosyası kurulduğundan beri değişti. Güveniyorsan klasöründen yeniden kur.`,
  },
  yenidenBaslat: "Yeniden başlat",
  kur: {
    baslik: "Klasörden eklenti kur",
    klasor: "Klasör",
    sec: "Klasör seç",
    baska: "Başka klasör",
    okunuyor: "Klasör okunuyor…",
    yerine: (eski: string) =>
      `Kurulu olan ${eski} sürümünün yerine geçer; izinleri yeniden sorulur.`,
    kapaliGelir: "Kurulan eklenti kapalı gelir; açarken ne yapabileceğini sen seçersin.",
    kur: "Kur",
  },
  ac: {
    baslik: (ad: string) => `${ad} eklentisini aç`,
    risk: "Bu program bilgisayarında senin yetkinle çalışır: dosyalarını okuyabilir, internete çıkabilir. Yazanına güvenmiyorsan açma.",
    izinler: "Neler yapabilsin",
    okur: "Sohbette yazılanları okusun",
    okurAciklama: "Bütün sohbetlerdeki mesajlarını ve ajanların cevaplarını görür.",
    yazar: "Sohbetlere mesaj yazsın",
    yazarAciklama:
      "Yazdığı mesaj ajanı çalıştırır ve başında eklentinin adı durur. Ajan senin izin ayarlarınla çalışır.",
    ac: "Aç",
    kaydet: "Kaydet",
  },
  deger: {
    baslik: (ad: string) => `${ad}: değerler`,
    aciklama: "Sistemin anahtar kasasında durur; yalnızca bu eklentiye verilir.",
    kayitli: "kayıtlı",
    yok: "girilmedi",
    kaydet: "Kaydet",
  },
  kaldirma: {
    baslik: (ad: string) => `${ad} kaldırılsın mı?`,
    ne: "Phoenix'teki kopyası, izinleri ve kayıtlı değerleri silinir. Kurduğun klasöre dokunulmaz.",
    kaldir: "Kaldır",
  },
  ret: {
    unknown: "Bu eklenti artık listede yok.",
    folder_unreadable: "Klasör okunamadı.",
    no_plugin_file: "Bu klasörde phoenix-eklenti.json dosyası yok; bu bir Phoenix eklentisi değil.",
    made_for_newer: "Bu eklenti daha yeni bir Phoenix için yazılmış.",
    id_invalid:
      "Eklentinin kimliği uygun değil: harf, rakam, - ve _ olabilir, “phoenix” ile başlayamaz.",
    name_taken: "Aynı adda bir MCP sunucun var. Önce onun adını değiştir.",
    asks_nothing: "Bu eklenti hiçbir şey yapmıyor: ne dinleyicisi, ne aracı, ne ajanı var.",
    too_large: "Klasör çok büyük: en çok 500 MB ve 20.000 dosya kurulabilir.",
    secret_in_text:
      "Tanım dosyasında açıkta bir şifre ya da anahtar var. Yazanı onu “secrets” listesine almalı.",
    not_what_was_seen: "Klasör sen baktıktan sonra değişti. Yeniden bak.",
    vault_failed: "Sistemin anahtar kasası değeri almadı.",
    copy_failed: "Dosyalar kopyalanamadı. Diskte yer var mı, bak.",
  },
  retAyrinti: {
    file_not_understood: (neden: string) => `Tanım dosyası anlaşılmadı: ${neden}`,
    command_invalid: (komut: string) => `Çalıştıracağı program bulunamadı: ${komut}`,
    value_name_invalid: (ad: string) => `Değer uygun değil: ${ad}`,
    link_inside: (dosya: string) =>
      `Klasörün içinde başka yere giden bir bağlantı var: ${dosya}. Böyle bir klasör kurulmaz.`,
    changed: (dosya: string) =>
      `“${dosya}” dosyası kurulduğundan beri değişti. Klasöründen yeniden kur.`,
    value_missing: (ad: string) => `Önce ${ad} değerini gir.`,
  },
};

export type EklentiMetinleri = typeof tr;
