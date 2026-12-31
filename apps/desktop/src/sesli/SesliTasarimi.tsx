import { Kutu } from "../ada/Ada";
import { CevapKarti } from "../cevap/CevapUygulama";
import { SesliIci, sesliKutusu } from "./SesliKutu";
import type { SesliSecimi } from "./SesliSaglayici";
import type { SesliHal } from "./useSesliSohbet";

const hicbirSey = () => {};
const OPUS = { ajan: "claude", ad: "Opus 5.6", caba: "high" } as const;

const HALLER: [ad: string, hal: Exclude<SesliHal, { tur: "yok" }>][] = [
  ["Adı söylendi", { tur: "dinliyor" }],
  ["Ne duyduğu", { tur: "duydu", metin: "Paint'i aç ve bir ev çiz." }],
  ["Cevabı söylüyor", { tur: "konusuyor" }],
  ["Kendisi yaptı", { tur: "yapildi", metin: "Hesap Makinesi açılıyor" }],
  ["Soru gitmedi", { tur: "gitmedi", neden: "baslamadi" }],
];

/** The island while the user speaks with Phoenix, for the design-data mode only. */
export function SesliTasarimi() {
  return (
    <main className="ada-pano">
      {HALLER.map(([ad, hal]) => (
        <figure key={ad}>
          <div className="ada-masa">
            <div className="ada-alan">
              <Kutu {...sesliKutusu(hal)}>
                <SesliIci hal={hal} karakter="sakin" kullanilan={OPUS} onSustur={hicbirSey} />
              </Kutu>
            </div>
          </div>
          <figcaption>{ad}</figcaption>
        </figure>
      ))}
    </main>
  );
}

const CEVAP =
  "Paint açık, evi çizdim:\n\n- iki pencere\n- bir kapı\n- bacadan çıkan duman\n\nDosyayı **kaydetmedim**; istersen adını söyle.";

/** The answer over the other windows, whole and still growing. */
export function CevapTasarimi() {
  return (
    <main
      className="ada-masa"
      style={{
        height: "100vh",
        borderRadius: 0,
        padding: 40,
        display: "grid",
        gap: 32,
        alignContent: "start",
      }}
    >
      <CevapKarti
        cevap={{ question: "Paint'i aç ve bir ev çiz.", text: CEVAP, is_whole: true, asks: false }}
        onTasi={hicbirSey}
        onKapat={hicbirSey}
      />
      <CevapKarti
        cevap={{
          question: "Yarın hava nasıl?",
          text: "Yarın İstanbul'da",
          is_whole: false,
          asks: false,
        }}
        onTasi={hicbirSey}
        onKapat={hicbirSey}
      />
    </main>
  );
}

/** The settings with everything there, and with the models still to come. */
export const ORNEK_SESLI: SesliSecimi = {
  ayar: {
    acik: true,
    dil: "tr",
    cevap: "sesli",
    ses: "F1",
    sormadan: true,
    mikrofonKapali: false,
    mikrofonTusu: "kapali",
  },
  onDegistir: hicbirSey,
  kulak: { durum: "started", hazir: true, neden: null },
  tusDurumu: "off",
  dosyalar: {
    hearing: { is_there: true, bytes: 633_748_820 },
    speaking: { is_there: false, bytes: 433_895_517 },
    on_card: { is_there: false, bytes: 1_937_154_101 },
    chinese: { is_there: false, bytes: 177_000_000 },
  },
  inen: null,
  indirmeSorunu: null,
  onIndir: hicbirSey,
  onDurdur: hicbirSey,
  onDene: hicbirSey,
  onOrtala: hicbirSey,
  dikte: { dikteBaslat: async () => "off", dikteBitir: async () => {} },
};

export const ORNEK_YAZILI: SesliSecimi = {
  ...ORNEK_SESLI,
  ayar: { ...ORNEK_SESLI.ayar, cevap: "yazi" },
  dosyalar: {
    hearing: { is_there: false, bytes: 633_748_820 },
    speaking: { is_there: false, bytes: 433_895_517 },
    on_card: { is_there: false, bytes: 1_937_154_101 },
    chinese: { is_there: false, bytes: 177_000_000 },
  },
  inen: { parca: "hearing", bayt: 240_000_000 },
};
