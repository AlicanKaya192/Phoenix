import type { ReactNode } from "react";
import { IzinIstegi, Kutu, Ozet, SormaKutusu } from "../ada/Ada";
import type { AdaIcerigi } from "../ada/adaIcerigi";
import {
  BILDIRIM_GENISLIK,
  BildirimKarti,
  HazirListesi,
  PanoListesi,
  YapilacakListesi,
} from "../adaEk/EkKartlar";
import { AdaSor, type AdaSorEkleri } from "./AdaSor";
import type { AdaSorDurumu } from "./useAdaSor";

const hicbirSey = () => undefined;
const OPUS = {
  id: "opus",
  name: "Opus 5.6",
  description: "En zor işler için",
  is_default: false,
  efforts: ["low", "medium", "high", "xhigh", "max"],
};
const SONNET = { ...OPUS, id: "sonnet", name: "Sonnet 5.6", description: "Günlük işler için" };
const HAIKU = { ...OPUS, id: "haiku", name: "Haiku 5.5", description: "En hızlısı" };

/** The box as it opens, before anything is asked. */
const BOS: AdaSorDurumu = {
  metin: "",
  yaz: hicbirSey,
  liste: null,
  listeyiAc: hicbirSey,
  gonder: hicbirSey,
  yeniSoru: hicbirSey,
  is: null,
  isDurumu: () => null,
  baslatYanda: async () => null,
  ajan: "claude",
  model: OPUS,
  caba: "high",
  raporlar: (["claude", "codex", "gemini"] as const).map((agent) => ({
    agent,
    state: { status: "ready", version: "2.1.332", login: "subscription" },
  })) as unknown as AdaSorDurumu["raporlar"],
  listeler: new Map([["claude", { durum: "hazir", modeller: [OPUS, SONNET, HAIKU] }]]),
  bak: hicbirSey,
  listele: hicbirSey,
  yenidenTara: hicbirSey,
  yerel: null,
  modelSec: hicbirSey,
  cabaSec: hicbirSey,
  projeler: ["C:\\kod\\odyssey", "C:\\kod\\atlas"],
  projesizOlur: true,
  yer: null,
  yerSec: hicbirSey,
  kayit: false,
  kayitSec: hicbirSey,
  bilgisayar: "off",
  bilgisayarSec: hicbirSey,
  bilgisayarAc: async () => {},
  oturum: null,
  soru: null,
  yanit: "",
  sonuc: 0,
  durum: { tur: "yok" },
  sor: () => true,
  devamEt: () => null,
  baskaProje: () => null,
  kullanilan: { ajan: "claude", ad: OPUS.name, caba: "high", model: OPUS },
  modeller: new Map(),
  olacagi: () => ({ ajan: "claude", ad: OPUS.name, caba: "high", model: OPUS }),
  modelDegistir: async () => ({ tur: "olmadi" }),
  ayril: () => undefined,
  oncekineDon: () => undefined,
  klasoru: () => null,
  yolda: false,
  suruyor: false,
  yazildi: false,
  isYapti: false,
  yaziliyor: false,
  sorulan: null,
  cevapla: hicbirSey,
  durdur: hicbirSey,
  sorun: null,
};
const YANIT = `Üç yol var, en hızlısı **ilki**:

1. \`git switch -c yeni-dal\` ile dal aç
2. Değişikliği oraya taşı
3. Eski dalı olduğu gibi bırak`;
const KIMDEN = {
  oturum: "ornek",
  kim: { ajan: "claude", ad: null },
  baslik: "Dal açmanın yolu",
  calisan: 1,
  programlar: [],
} as const;
const CALISIYOR = {
  tur: "calisiyor",
  adimlar: [{ kimlik: "ornek", tur: "komut", ne: "git status", kod: null, biter: false }],
  ...KIMDEN,
} satisfies AdaIcerigi;
const IZIN = {
  tur: "izin",
  ...KIMDEN,
  proje: "odyssey",
  anMs: 0,
  baskaBekleyen: 0,
  istek: {
    kimlik: "ornek",
    parmakIzi: "ornek",
    arac: "Bash",
    hedef: "git switch -c yeni-dal",
    adim: null,
    yikici: false,
  },
} satisfies AdaIcerigi;
const ORTAK = {
  onayVerilebilir: true,
  karakter: "sakin",
  simdiMs: 12_000,
  onSohbet: hicbirSey,
  onYanit: hicbirSey,
} as const;
const SORULMUS = { ...BOS, oturum: "ornek", soru: "Bu değişikliği ayrı bir dala nasıl alırım?" };

const YAPILACAKLAR = {
  liste: [
    { kimlik: "1", metin: "CHANGELOG 2.1.1 taslağı", bitti: true },
    { kimlik: "2", metin: "Codex'in farkını incele", bitti: false },
    { kimlik: "3", metin: "2.1.1 etiketini at", bitti: false },
  ],
  ekle: () => true,
  isaretle: hicbirSey,
  sil: hicbirSey,
};
const PANO = {
  kopyalar: [
    { kimlik: 3, metin: "git push origin fix/derse-don-konumu", anMs: 1_798_469_580_000 },
    { kimlik: 2, metin: null, anMs: 1_798_469_460_000 },
    { kimlik: 1, metin: "tests/test_geri_tusu.py", anMs: 1_798_469_400_000 },
  ],
  kopyala: async () => {},
  unut: hicbirSey,
  hepsiniUnut: hicbirSey,
};
const EKLER = {
  listeler: [
    {
      ad: "hazir",
      etiket: "Hazır komutlar",
      simge: "simsek",
      icerik: <HazirListesi hazir={{ yap: async () => true }} onYapildi={hicbirSey} />,
    },
    {
      ad: "pano",
      etiket: "Pano geçmişi",
      simge: "copy",
      icerik: <PanoListesi ekler={PANO} dil="tr" onKopyalandi={hicbirSey} />,
    },
    {
      ad: "yapilacaklar",
      etiket: "Yapılacaklar",
      simge: "liste",
      icerik: <YapilacakListesi yapilacaklar={YAPILACAKLAR} />,
    },
  ],
  anla: () => null,
  yapilan: null,
  temizle: hicbirSey,
} satisfies AdaSorEkleri;

/** The states of the box, for the design-data mode only. */
export function AdaSorTasarimi() {
  const kutular: [string, AdaSorDurumu, ReactNode, string | null][] = [
    ["Açıldı", BOS, null, null],
    ["Yazılıyor", { ...BOS, metin: "Bu değişikliği ayrı bir dala nasıl alırım?" }, null, null],
    ["Çalışıyor", SORULMUS, <Ozet key="o" {...ORTAK} icerik={CALISIYOR} />, null],
    ["Cevap geldi", { ...SORULMUS, yanit: YANIT }, null, "Codex izin istiyor"],
    [
      "İzin istiyor",
      { ...SORULMUS, yanit: "Dalı açıyorum.", durum: IZIN },
      <IzinIstegi key="i" {...ORTAK} icerik={IZIN} />,
      null,
    ],
    [
      "Proje gerek",
      { ...BOS, ajan: "plugin", model: null, caba: null, projesizOlur: false, sorun: "projeGerek" },
      null,
      null,
    ],
    ["Hazır komutlar", { ...BOS, liste: "hazir" }, null, null],
    ["Pano geçmişi", { ...BOS, liste: "pano" }, null, null],
    ["Yapılacaklar", { ...BOS, liste: "yapilacaklar" }, null, null],
  ];
  return (
    <main className="ada-pano as-pano">
      {kutular.map(([ad, sor, hal, baskasi]) => (
        <figure key={ad}>
          <div className="ada-masa">
            <div className="ada-alan">
              <SormaKutusu>
                <AdaSor
                  sor={sor}
                  hal={hal}
                  ekler={EKLER}
                  baskasi={baskasi}
                  onSohbet={hicbirSey}
                  onKapat={hicbirSey}
                />
              </SormaKutusu>
            </div>
          </div>
          <figcaption>{ad}</figcaption>
        </figure>
      ))}
      <figure>
        <div className="ada-masa">
          <div className="ada-alan">
            <Kutu acik={false} genislik={BILDIRIM_GENISLIK} tur="bildirim">
              <BildirimKarti
                bildirim={{ program: "Telegram", sayi: 1, metin: null }}
                onKapat={hicbirSey}
              />
            </Kutu>
          </div>
        </div>
        <figcaption>Başka uygulamadan bildirim</figcaption>
      </figure>
    </main>
  );
}
