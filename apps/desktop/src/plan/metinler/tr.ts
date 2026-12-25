/** The plan an agent shows first (v5d.py `plan_gate`). */
export const tr = {
  oncePlan: "Önce plan iste",
  planIsteme: "Plan istemeyi bırak",
  bekliyor: "Plan · onay bekliyor",
  degisti: "Plan değişti, yeniden onay gerekiyor",
  onaylandi: "Plan onaylandı",
  reddedildi: "Plan reddedildi",
  onaylanmadi: "Plan onaylanmadı",
  /** Another plan took its place, or the user no longer wants one. */
  geriCekildi: "Plan geçerliliğini yitirdi",
  adimSayisi: (sayi: number) => `${sayi} adım`,
  oncekiGecersiz: "Önceki onay geçersiz.",
  degistirilemedi: "Plan isteği değiştirilemedi; eskisi gibi sürüyor.",
  reddet: "Reddet",
  onayla: "Onayla",
  yenidenOnayla: "Yeniden onayla",
  ozetKaydedilir: "Onayladığında planın özeti kaydedilir.",
  adimdanSonrasi: (no: number) => `Yeni onaya kadar ${no}. adım ve sonrası çalışmaz.`,
  /** A step cannot vouch for a shell command, and the card says so. */
  kabuk:
    "Onay, yalnızca adımlarda yazan dosyalara yazmaya izin verir. Kabuk komutları bir adıma bağlanamaz: izin kuralın yoksa, yalnızca okuyanlar dışında her komut en gevşek ayarda bile sana sorulur.",
  dosyaYazmaz: "dosya yazmaz",
  klasorunTamami: "klasörün tamamı",
  onaylananOzet: (saat: string) => `Onaylanan özet · ${saat}`,
  isaret: { added: "eklendi", removed: "çıkarıldı", finished: "bitti" },
  onayAyraci: (sayi: number) => `Plan onaylandı · ${sayi} adım · özet kaydedildi`,
  adim: (no: number) => `${no}. adım`,
  adimBitti: (no: number) => `${no}. adım bitti`,
  onaysiz: "onaysız, çalıştırılmadı",
  /** Opens the plan as a document beside the chat. */
  ac: "Aç",
  kapat: "Planı kapat",
  acik: "Sağda açık",
  belge: {
    baslik: "Plan",
    adimlar: "Adımlar",
    cikarilan: "Çıkarılan adımlar",
    no: "No",
    adim: "Adım",
    dosyalar: "Dosyalar",
    durum: "Durum",
  },
  ipucu: {
    isteniyor: (proje: string) => `${proje} · önce plan isteniyor · onaysız adım çalışmaz`,
    izliyor: (proje: string) => `${proje} · ana oturumun planına bağlı · onaysız adım çalışmaz`,
    bekliyor: (proje: string) => `${proje} · plan onay bekliyor · onaysız adım çalışmaz`,
    yeniden: (proje: string) => `${proje} · plan yeniden onay bekliyor · onaysız adım çalışmaz`,
  },
};

export type PlanMetinleri = typeof tr;
