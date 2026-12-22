/*
 * The design's sample sessions (v6e.py `OTURUM`), shown only in the design-data mode. Like the
 * other sample data they stay in Turkish whatever the interface language is.
 */

import type { ReactNode } from "react";
import type { Arac, FarkSatiri, Oge, Parca } from "../durum/sohbet";
import { Avatar } from "../ortak/Avatar";
import type { AvatarTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { OturumHali } from "./oturumHali";

export interface OrnekOturum {
  /** Its row in the sample sidebar. */
  kimlik: string;
  baslik: string;
  ajanlar: AvatarTuru[];
  hal: OturumHali;
  ajanMetni: string;
  yuzde: number;
  dal: string;
  ogeler: Oge[];
  /** Cards nothing in the application draws yet, after the last reply. */
  ek?: ReactNode;
  /** The agent is still writing: the caret after its last word. */
  yaziyor?: boolean;
}

function arac(kimlik: string, ad: string, girdi: Arac["girdi"], ozet: string | null): Arac {
  return { kimlik, ad, girdi, bitti: true, hatali: false, ozet };
}

const oku = (dosya: string, ozet: string) => arac(dosya, "Read", { file_path: dosya }, ozet);
const ara = (aranan: string, ozet: string) => arac(aranan, "Grep", { pattern: aranan }, ozet);
/** Calls a closed group does not show. */
const gizliler = (sayi: number) =>
  Array.from({ length: sayi }, (_, sira) => arac(`gizli-${sira}`, "Glob", {}, null));

const araclar = (...liste: Arac[]): Parca => ({ tur: "araclar", araclar: liste, sureMs: null });
const metin = (yazi: string): Parca => ({ tur: "metin", metin: yazi });
const fark = (
  dosya: string,
  eklenen: number,
  silinen: number,
  satirlar: [number, FarkSatiri["isaret"], string][],
): Parca => ({
  tur: "fark",
  dosya,
  eklenen,
  silinen,
  satirlar: satirlar.map(([no, isaret, yazi]) => ({ no, isaret, metin: yazi })),
});
const kullanici = (kimlik: number, yazi: string): Oge => ({
  tur: "kullanici",
  kimlik,
  metin: yazi,
});
const ajan = (kimlik: number, tur: "claude" | "codex", alt: string, ...parcalar: Parca[]): Oge => ({
  tur: "ajan",
  kimlik,
  ajan: tur,
  alt,
  parcalar,
});

function Kart({ satirlar }: { satirlar: ReactNode[] }) {
  return (
    <div className="yy-ornek-kart">
      {satirlar.map((satir, sira) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the sample's lines never move
        <div className="yy-ornek-satir" key={sira}>
          <Simge ad="check" boyut={13} kalinlik={2.4} />
          <span>{satir}</span>
        </div>
      ))}
    </div>
  );
}

const Kod = ({ children }: { children: string }) => <span className="mono">{children}</span>;

export const GERI: OrnekOturum = {
  kimlik: "geri-tusu",
  baslik: "Geri tuşu derse dönerken konumu kaybediyor",
  ajanlar: ["claude", "codex"],
  hal: "onay",
  ajanMetni: "Codex · gpt-5-codex",
  yuzde: 23,
  dal: "fix/derse-don-konumu",
  ogeler: [
    kullanici(
      1,
      "Menüden açılan ekranlardan derse dönünce oynatıcı başa sarıyor. Codex düzeltsin, Claude incelesin; testler geçmeden birleştirme yok.",
    ),
    ajan(
      2,
      "claude",
      "Opus 5.5 · sıra bekliyor",
      araclar(
        ...gizliler(1),
        oku("app/ders/oynatici.py", "214 satır okundu"),
        ara("konum_kaydet", "6 eşleşme"),
      ),
      metin(
        "Sorun `DersOynatici.geri_yukle()` içinde: konum yalnızca adım numarası olarak saklanıyor, satır ve kaydırma kayboluyor. Düzeltmeyi Codex'e devrettim; farkı ben inceleyeceğim.",
      ),
    ),
    { tur: "devir", kimlik: 3, kimden: "claude", kime: "codex", saat: "" },
    ajan(
      4,
      "codex",
      "gpt-5-codex · onay bekliyor",
      fark("app/ders/oynatici.py", 9, 2, [
        [86, " ", "def geri_yukle(self, kayit):"],
        [88, "-", "    self.konum = kayit.adim"],
        [88, "+", "    self.konum = Konum(kayit.adim, kayit.satir)"],
        [89, "+", "    self._durum.kaydet(self.konum)"],
      ]),
      {
        tur: "izin",
        istekKimligi: "tasarim",
        parmakIzi: "tasarim",
        arac: "Bash",
        girdi: { command: "pytest tests/test_geri_tusu.py -q" },
        risk: "normal",
        oturumKapsami: null,
        karar: null,
        kaynak: null,
        telefonaGitti: false,
      },
    ),
  ],
};

export const SEMA: OrnekOturum = {
  kimlik: "sql",
  baslik: "Canlı şema: SQL dersleri",
  ajanlar: ["claude"],
  hal: "calisiyor",
  ajanMetni: "Claude · Opus 5.5",
  yuzde: 41,
  dal: "ozellik/canli-sema",
  yaziyor: true,
  ogeler: [
    kullanici(
      1,
      "Dersteki sorgu çalışınca şema canlı güncellensin. JOIN dersinden başla; tablo adları Türkçe kalsın.",
    ),
    ajan(
      2,
      "claude",
      "Opus 5.5",
      araclar(
        ...gizliler(2),
        oku("app/sema/canli.py", "162 satır okundu"),
        ara("sema_guncelle", "3 eşleşme"),
      ),
      metin(
        "Şema şu an yalnızca ders açılırken çiziliyor. Sorgu bitince `sema_guncelle()` çağrısı ekleyeceğim; değişen tablo kısa süre vurgulanacak.",
      ),
    ),
    kullanici(3, "Olur. Vurgu yarım saniyeyi geçmesin; hareketi azalt açıkken hiç oynamasın."),
    ajan(
      4,
      "claude",
      "Opus 5.5 · yazıyor",
      metin("Vurgu 400 ms; hareketi azalt açıkken yalnızca renk değişir."),
      fark("app/sema/canli.py", 14, 3, [
        [41, " ", "def sorgu_bitti(self, sonuc):"],
        [42, "-", "    self.cizelge.yenile()"],
        [42, "+", "    degisen = self.sema.fark(sonuc)"],
        [43, "+", "    self.sema_guncelle(degisen)"],
      ]),
      metin(
        "Şimdi JOIN dersinin örnek verisinde `ogrenciler` ile `kayitlar` tablolarını bağlıyorum",
      ),
    ),
  ],
};

export const NOTLAR: OrnekOturum = {
  kimlik: "changelog",
  baslik: "CHANGELOG 2.1.1 taslağı",
  ajanlar: ["claude"],
  hal: "calisiyor",
  ajanMetni: "Claude · Sonnet 5.5",
  yuzde: 12,
  dal: "main",
  ogeler: [
    kullanici(
      1,
      "2.1.1 için CHANGELOG taslağını çıkar; yalnızca kullanıcının fark edeceği değişiklikler olsun.",
    ),
    ajan(
      2,
      "claude",
      "Sonnet 5.5 · yazıyor",
      araclar(
        arac("degisiklikler", "Read", { file_path: "CHANGELOG.md" }, null),
        arac("git", "Bash", { command: "git log v2.1.0..HEAD" }, "23 commit"),
      ),
      metin("23 commit'ten 6'sı kullanıcıya dokunuyor. İlk üçü hazır:"),
    ),
  ],
  ek: (
    <>
      <Kart
        satirlar={[
          "Düzeltildi: Mac'te açılışta boş pencere",
          "Düzeltildi: uzun derslerde kaydırma takılması",
          "Eklendi: derslerde klavye kısayolları",
        ]}
      />
      <p className="yy-yaziyor">Kalan üçünü yazıyorum</p>
    </>
  ),
};

export const MAC: OrnekOturum = {
  kimlik: "mac",
  baslik: "Mac derlemesi CI'da düşüyor",
  ajanlar: ["claude", "codex"],
  hal: "sira",
  ajanMetni: "Codex · gpt-5-codex",
  yuzde: 8,
  dal: "fix/mac-imzalama",
  ogeler: [
    kullanici(1, "Mac derlemesi CI'da imzalama adımında düşüyor. Günlüğe bak, nedenini bul."),
    ajan(2, "codex", "gpt-5-codex · sıra bekliyor"),
  ],
  ek: (
    <div className="yy-ornek-kart yy-ornek-sira">
      <div className="yy-ornek-kartbas">
        <Simge ad="saat" boyut={15} kalinlik={2} />
        <b>Sırada 1. · 2 dk</b>
      </div>
      <div className="yy-not">
        Aynı anda en çok 3 ajan çalışıyor. Biri bitince Codex kendiliğinden başlar; mesajın
        kaybolmaz.
      </div>
      <button type="button" className="lnk">
        Sınırı Ayarlar'da değiştir
      </button>
    </div>
  ),
};

export const SURUM: OrnekOturum = {
  kimlik: "surum",
  baslik: "2.1.0 sürüm notu ve etiket",
  ajanlar: ["codex"],
  hal: "bitti",
  ajanMetni: "Codex · gpt-5-codex",
  yuzde: 36,
  dal: "main",
  ogeler: [
    kullanici(1, "2.1.0 sürüm notunu yaz, etiketi at."),
    ajan(
      2,
      "codex",
      "gpt-5-codex · dün 18:42",
      metin("Sürüm notu yazıldı, etiket atıldı. Uzak depoya göndermeyi sana bıraktım."),
    ),
  ],
  ek: (
    <Kart
      satirlar={[
        <>
          <Kod>docs/surum-notlari/2.1.0.md</Kod> yazıldı
        </>,
        <>
          <Kod>v2.1.0</Kod> etiketi yerelde
        </>,
        "4 test geçti",
      ]}
    />
  ),
};

/** A local model's session; no agent the application runs is drawn this way yet. */
export const SORU: OrnekOturum = {
  kimlik: "soru",
  baslik: "Soru kalitesi denetimi",
  ajanlar: ["yerel"],
  hal: "bosta",
  ajanMetni: "Yerel · qwen3-coder:30b",
  yuzde: 19,
  dal: "main",
  ogeler: [kullanici(1, "Bölüm 3'ün sorularında belirsiz olan var mı?")],
};

export function YerelCevap() {
  return (
    <div className="amsg">
      <div className="who">
        <Avatar harf="Q" renk="var(--local)" boyut={20} halka="var(--bg)" />
        <b>Yerel</b>
        <span>qwen3-coder:30b</span>
      </div>
      <p>
        12 sorudan 2'si belirsiz: 3.4'te “en hızlı” sözünün neye göre olduğu yazmıyor, 3.9'da iki
        şık da doğru sayılabilir. Öteki 10 soru açık.
      </p>
    </div>
  );
}

/** The captions of the design's frame about a narrow window. */
export const DAR_PENCERE = {
  baslik: "Pencere daralınca",
  aciklama:
    "Bir bölme 360 pikselden dar çizilmez. Sığmayan bölme kapanmaz, sekmeye iner; yazdığın bölme her zaman görünür kalır, onay bekleyen sekme dolu renkle işaretlenir. 1.100 pikselin altında kenar çubuğu gizlenir.",
  pencereler: [
    { genislik: 880, ad: "880 piksel", not: "4 bölmeden 2'si yan yana, 2'si sekmede" },
    { genislik: 440, ad: "440 piksel", not: "tek bölme, 3'ü sekmede" },
  ],
};
