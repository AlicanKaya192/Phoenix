import type { MergeEnd } from "../../../protokol/uretilen/MergeEnd";
import type { MergeRefusal } from "../../../protokol/uretilen/MergeRefusal";

type Durumlar =
  | "ready"
  | "waiting"
  | "trying"
  | "passed"
  | "culprit"
  | "conflicted"
  | "not_together"
  | "nothing"
  | "missing";
type Sonuclar =
  "running" | "passed" | "failed" | "timed_out" | "stopped" | "interrupted" | "not_started";

const durumlar: Record<Durumlar, string> = {
  ready: "hazır",
  waiting: "sırada",
  trying: "deneniyor",
  passed: "geçti",
  culprit: "sorun çıkarıyor",
  conflicted: "çakıştı",
  not_together: "birlikte geçmiyor",
  nothing: "yenilik yok",
  missing: "dal bulunamadı",
};

const sonuclar: Record<Sonuclar, string> = {
  running: "deneniyor",
  passed: "geçti",
  failed: "başarısız",
  timed_out: "süre doldu",
  stopped: "durduruldu",
  interrupted: "yarıda kaldı",
  not_started: "çalıştırılamadı",
};

/** How a run ended, where there is something to say beside the approval. */
const bitisler: Record<Exclude<MergeEnd, "passed" | "merged">, string> = {
  nothing_left: "Birleştirilebilecek dal kalmadı.",
  target_fails:
    "Komut, dallar olmadan da geçmiyor. Bu yüzden hiçbir dal suçlanmadı. Önce komutu ya da ana dalı düzelt.",
  stopped: "Deneme durduruldu.",
  interrupted: "Phoenix kapandığı için deneme yarıda kaldı. Kendiliğinden sürmez; yeniden dene.",
  broken: "Deneme yapılamadı: git ya da komut çalıştırılamadı.",
};

type Redler = Exclude<MergeRefusal["reason"], "unsaved" | "open_elsewhere">;
const redler: Record<Redler, string> = {
  locked_by_policy: "Bu bilgisayarın politika dosyası birleştirme kuyruğuna izin vermiyor.",
  not_a_repository: "Bu klasör bir git deposu değil.",
  off: "Birleştirme kuyruğu kapalı.",
  invalid_command:
    "Komut boş olamaz, tek satır olmalı, 1000 karakteri geçmemeli ve görünmeyen karakter içermemeli.",
  invalid_limit: "Süre 1 ile 240 dakika arasında olmalı.",
  unknown_branch: "Bu dal artık yok ya da kuyruğa konamaz.",
  empty: "Kuyrukta dal yok.",
  full: "Kuyruk dolu; en çok 20 dal alır.",
  running: "Deneme sürerken bu yapılamaz. Önce durdur.",
  not_what_was_seen: "Görüp onayladığın şey değişmiş; hiçbir şey yapılmadı. Yeniden bak.",
  moved: "Ana dal ya da bir dal ilerlemiş; onay geçersiz. Yeniden dene.",
  unfinished:
    "Proje klasöründe bitmemiş bir birleştirme ya da rebase var. Önce onu bitir ya da iptal et.",
  agent_working: "Proje klasöründe bir ajan çalışıyor. Turu bitince yeniden dene.",
};

export const tr = {
  bolum: "Dosyalar bölümü",
  degisiklikler: "Değişiklikler",
  baslik: "Birleştirme kuyruğu",
  alt: "dalları birlikte dener",

  hazirDal: (n: number) => `birleşmeye hazır ${n} dal`,
  kuyruktaDal: (n: number) => `kuyrukta ${n} dal`,
  kuyrukKapali: "kuyruk kapalı",
  test: "test:",
  bulunanaKadar: (hedef: string) => `Sorun çıkaran dal bulunana kadar ${hedef} değişmez`,
  onayindaDegisir: (hedef: string) => `${hedef} yalnızca senin onayınla değişir`,
  onayBekliyor: (hedef: string) => `${hedef} senin onayını bekliyor`,

  acik: "Açık",
  kapali: "Kapalı",
  politika: "Politika birleştirme kuyruğunu kapatır.",
  seninKomutun: "senin yazdığın komut",
  enCok: (dakika: number) => `en çok ${dakika} dk`,
  degistir: "Değiştir",
  dene: "Dene",
  durdur: "Durdur",
  durduruluyor: "Durduruluyor…",

  dal: "Dal",
  ajan: "Ajan",
  deneme: "Deneme",
  durum: "Durum",
  durumlar,
  kuyrugaKoy: "Kuyruğa koy",
  kuyrugaKoyDal: (dal: string) => `Kuyruğa koy: ${dal}`,
  cikar: "Çıkar",
  cikarDal: (dal: string) => `Kuyruktan çıkar: ${dal}`,
  hedefleCakisan: (hedef: string) => `${hedef} ile çakışan dosyalar:`,
  oncekilerleCakisan: "Kuyruktaki önceki dallarla çakışan dosyalar:",
  ortakGecmisYok: (hedef: string) => `Bu dalın ${hedef} ile ortak geçmişi yok; birleştirilemez.`,
  cakismaNotu: "Çakışma kendiliğinden çözülmez.",
  dalYok: "Ana dalda olmayan commit'i bulunan başka dal yok.",
  dahaVar: (n: number) => `ve ${n} tane daha`,
  kapaliNotu: "Kuyruk kapalıyken dallar elle birleştirilir.",
  bosNotu: "Kuyrukta dal yok. Denemek istediğin dalları kuyruğa koy.",

  agac: (no: number) => `Deneme ${no} · geçmeyen toplu birleştirme ikiye bölünür`,
  dalSayisi: (n: number) => `${n} dal`,
  tekBasina: (hedef: string) => `${hedef} tek başına`,
  sonDeneme: "son deneme",
  sonuclar,
  bulgular: {
    split: "ikiye bölündü",
    culprit: "sorun çıkaran dal",
    not_together: "birlikte geçmiyor",
  },
  sure: (saniye: number) => `${saniye} sn`,

  cikti: (ad: string) => `Test çıktısı · ${ad}`,
  ciktiYok: "Komut bir şey yazmadı.",
  ciktiKesik: "Yalnızca çıktının sonu gösteriliyor.",
  bolundu: (ad: string) => `Hangi dalın bozduğu henüz bilinmiyor; ${ad} ikiye bölündü.`,
  suclu: (dal: string) => `${dal} tek başına da geçmiyor; kuyruktan çıkarıldı.`,
  birlikte:
    "Dallar ayrı ayrı geçiyor, birlikte geçmiyor. Tek bir dal suçlanmadı; birini kuyruktan çıkarıp yeniden dene.",

  anaDal: "Ana dal",
  degismedi: "değişmedi",
  araniyor: "değişmedi · sorun çıkaran dal aranıyor",
  onayBekleniyor: "onay bekliyor",
  birlesti: "birleştirildi",
  sonBirlestirme: (an: string) => `son birleştirme: ${an}`,
  oncekiCommit: (commit: string) => `Bundan önceki commit: ${commit}`,
  anaDalNotu: "Ana dala yazan her birleştirme senin onayını ister. Test komutunu sen verirsin.",
  incele: "İncele ve birleştir",
  bitisler,
  eskidi: "Ana dal ya da bir dal ilerledi; bu denemenin onayı artık geçersiz. Yeniden dene.",
  kalanKlasorler: "Silinmeyen deneme klasörleri. İçlerinde başka yerde olmayan bir şey var:",

  okunuyor: "Kuyruk okunuyor…",
  okunamadi: "Kuyruk okunamadı. Birkaç saniye sonra yeniden denenecek.",
  projeYok: "Birleştirme kuyruğu için önce bir proje klasörü seç.",
  depoDegil: "Bu klasör, commit'i olan bir git deposu değil. Birleştirme kuyruğu burada çalışmaz.",

  kur: {
    ac: "Birleştirme kuyruğunu aç",
    ayarla: "Birleştirme kuyruğunu ayarla",
    aciklama:
      "Kuyruk, sıradaki dalları Phoenix'in ayrı bir klasöründe birleştirir ve test komutunu orada çalıştırır. Ana dala yazmadan önce yine onay istenir.",
    uyari: "Komut, ajanların yazdığı kodu bu bilgisayarda senin yetkinle çalıştırır.",
    komut: "Test komutu",
    komutNotu:
      "Komutu sen yazarsın; kuyruk komutu değiştirmez, tahmin etmez. Her deneme temiz bir klasörde başlar: kurulum gerekiyorsa komuta ekle.",
    sure: "En çok kaç dakika sürsün",
    anaDal: "Ana dal",
    bunuKullan: (dal: string) => `Bunun yerine: ${dal}`,
    dalsiz: "Proje klasöründe bir dal açık değil. Önce ana dalını aç.",
    onay: "Aç",
    kaydet: "Kaydet",
  },
  onay: {
    baslik: "Ana dala birleştirilsin mi?",
    ozet: (hedef: string, n: number) => `${hedef} ← ${n} dal`,
    gecti: (komut: string) => `${komut} geçti`,
    simdiki: (hedef: string, commit: string) => `${hedef} şu an ${commit} commit'inde.`,
    cikarildi: (dal: string) => `${dal} girmeyecek.`,
    onaylamazsan: (hedef: string) => `Onaylamazsan ${hedef} değişmez. Dallar silinmez.`,
    birlestir: "Birleştir",
    birlestiriliyor: "Birleştiriliyor…",
  },
  iptal: "İptal",
  kapat: "Kapat",

  redler,
  kaydedilmemis: (n: number) =>
    `Birleştirilmedi: proje klasöründe kaydedilmemiş ${n} dosya var. Önce bunları commit et ya da taşı:`,
  baskaYerde: (yol: string) => `Birleştirilmedi: ana dal başka bir klasörde açık: ${yol}`,
  yapilamadi: (neden: string) => `Yapılamadı: ${neden}`,

  /** For the security audit. */
  denetim: (n: number) =>
    n === 0 ? "Birleştirme kuyruğu kapalı" : `Birleştirme kuyruğu ${n} projede açık`,
};

export type BirlestirmeMetinleri = typeof tr;
