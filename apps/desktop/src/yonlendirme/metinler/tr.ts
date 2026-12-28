export const tr = {
  eklerle: "Kelimeleri ekleriyle de bul",
  eklerleAciklama:
    "“test” yazan kural “testleri” ve “testten” sözcüklerinde de eşleşir; Phoenix'in bütün dillerinde böyledir. Kapatırsan yalnızca kelimenin kendisi sayılır.",
  baslik: "Model yönlendirme",
  anahtar: "Görev boyutuna göre model seç",
  uyari:
    "Açınca her iş yazdığın kurala göre seçilen modele gider; iş ve kod başka bir sağlayıcıya gidebilir.",
  acBasligi: "Modeli kurallar seçsin mi?",
  acNotu: "Modelini elle seçtiğin sohbete kural karışmaz.",
  ac: "Aç",

  kurallar: "Kurallar · yukarıdan aşağı ilk eşleşen seçer",
  ornek: "örnek: anahtar açıkken",
  sira: "Sıra",
  kosul: "Koşul",
  kademeVeModel: "Kademe ve model",
  kademeler: { light: "Hafif", medium: "Orta", heavy: "Ağır" },
  bos: "Henüz kural yok. Kural yokken her yeni sohbet alttaki modelle başlar.",
  hicbiri: "Hiçbiri eşleşmezse",
  hicbiriAciklama: "Yeni sohbet bununla başlar; açık sohbetin modeli değişmez.",
  varsayilaniDuzenle: "Hiçbiri eşleşmezse satırını düzenle",
  secenekler: (kural: string) => `${kural}: seçenekler`,
  duzenle: "Düzenle",
  yukari: "Yukarı taşı",
  asagi: "Aşağı taşı",
  kendiSecer: (ajan: string) => `${ajan} · modeli kendi seçer`,
  tasindi: (kural: string, sira: number) => `${kural}: yeni sırası ${sira}`,

  isTarifi: "İş tarifi",
  isTarifiOrnegi: "Bir iş yaz; hiçbir şey başlamaz, yalnızca seçecek kural görünür.",
  planAcikmis: "Önce plan açıkmış gibi dene",
  secenKural: "Seçen kural:",
  eslesenYok: "Eşleşen kural yok:",
  sorulur: "önce sana sorulur",

  yukseltme: "Yükseltme",
  sor: "Daha pahalı modele geçmeden sor",
  sorAciklama: "Kural daha pahalı bir kademe seçerse iş durur ve sana sorulur.",

  ozet: {
    biri: (kelimeler: string) => `şunlardan biri geçiyorsa: ${kelimeler}`,
    hepsi: (kelimeler: string) => `şunların hepsi geçiyorsa: ${kelimeler}`,
    uzunluk: {
      enAz: (n: number) => `mesaj en az ${n} karakterse`,
      enCok: (n: number) => `mesaj en çok ${n} karakterse`,
      arasi: (a: number, b: number) => `mesaj ${a} ile ${b} karakter arasındaysa`,
    },
    dosya: {
      enAz: (n: number) => `en az ${n} dosya varsa`,
      enCok: (n: number) => `en çok ${n} dosya varsa`,
      arasi: (a: number, b: number) => `${a} ile ${b} arasında dosya varsa`,
    },
    plan: "önce plan açıksa",
  },

  form: {
    yeni: "Kural ekle",
    duzenle: "Kuralı düzenle",
    varsayilan: "Hiçbiri eşleşmezse",
    ad: "Koşul",
    adYardimi: "Kendi sözünle yaz. Eşleşmeye aşağıdaki alanlar karar verir.",
    biri: "Şu kelimelerden biri geçsin",
    hepsi: "Şu kelimelerin hepsi geçsin",
    kelimeYardimi: "Virgülle ayır. Kelimenin tamamı aranır, büyük küçük harf fark etmez.",
    uzunluk: "Mesaj uzunluğu, karakter",
    dosya: "Eklenen ya da adı geçen dosya",
    enAz: "en az",
    enCok: "en çok",
    plan: "Önce plan açık olsun",
    kademe: "Kademe",
    kademeYardimi: "Pahalılık sırasını sen verirsin; Phoenix fiyat bilmez.",
    ajan: "Ajan",
    model: "Model",
    modelYukleniyor: "Model listesi geliyor",
    modelAlinamadi: "Model listesi alınamadı",
    listedeYok: "listede yok",
    kaydet: "Kaydet",
    eksik: {
      ad: "Koşula bir ad yaz.",
      kosul: "En az bir koşul doldur.",
      sira: "En az, en çoktan büyük olamaz.",
      model: "Bir model seç.",
    },
  },

  sorun: {
    locked_by_policy: (ajan: string) => `Politika dosyası izin vermiyor: ${ajan}`,
    agent_not_ready: (ajan: string) => `${ajan} bağlı değil`,
    model_gone: (model: string) => `Bu model artık listede yok: ${model}`,
    local_model_off: (model: string) => `Bu yerel model açık değil: ${model}`,
    needs_project: (ajan: string) => `Projesiz oturumda çalışmaz: ${ajan}`,
  },

  kart: {
    baslik: "Daha pahalı modele geçilsin mi?",
    kural: (no: string, ad: string) => `kural ${no} · ${ad}`,
    kademe: (once: string, sonra: string) => `senin sıranda ${once} → ${sonra}`,
    kademesiz: (sonra: string) => `senin sıranda ${sonra}`,
    evet: (model: string) => `Evet, bu iş için ${model} modeline geç`,
    hayir: (model: string) => `Hayır, ${model} ile sürdür`,
    hayirYeni: (model: string) => `Hayır, ${model} ile başla`,
    not: "Mesajın gönderilmedi. Sen onaylamadan model değişmez.",
    durdu: "Mesaj gönderilmedi",
    durduNotu:
      "Kural atlanmadı, başka model denenmedi. Kuralı ya da ajanı düzeltip yeniden gönder.",
    kurallariAc: "Kuralları aç",
  },

  secti: {
    picked: (no: string) => `kural ${no} seçti`,
    approved: (no: string) => `kural ${no} · sen onayladın`,
    declined: (no: string) => `kural ${no} · sen istemedin`,
    other_agent: (no: string) => `kural ${no} · başka ajan ister, değişmedi`,
    varsayilan: "eşleşen kural yok",
  },
  kuralNo: (no: string) => `kural ${no}`,

  kurallarSecsin: "Kurallar seçsin",
  cip: "Modeli kurallar seçer",
};

export type YonlendirmeMetinleri = typeof tr;
