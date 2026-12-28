import { Ada, type AdaProps } from "./Ada";
import "./ada.css";

/** The design's sample states (v3b.py `island_board`), for the design-data mode only. */
const KIMDEN = { oturum: "ornek", calisan: 1 };
const SIMDI = 42_000;
const ACIK: AdaProps["icerik"] = {
  tur: "calisiyor",
  kim: { ajan: "claude", ad: null },
  adim: {
    metin: "Cevapları yaz",
    sira: 2,
    toplam: 7,
    oran: { biten: 1, toplam: 7 },
    hepsi: [
      "Ödevi oku",
      "Cevapları yaz",
      "Kaynakları ekle",
      "Yazımı denetle",
      "Kapağı hazırla",
      "PDF yap",
      "Klasöre koy",
    ].map((metin, sira) => ({ metin, biter: sira < 1 })),
  },
  adimlar: [
    { kimlik: "1", tur: "oku", ne: "odev.docx", kod: null, biter: true },
    { kimlik: "2", tur: "web", ne: "medeni hukuk ehliyet türleri", kod: null, biter: true },
    { kimlik: "3", tur: "yaz", ne: "cevaplar.md", kod: null, biter: false },
  ],
  baslik: "",
  programlar: [],
  ...KIMDEN,
};
const DURUMLAR: [ad: string, icerik: AdaProps["icerik"], serit?: boolean][] = [
  ["Gizli (uyandırma şeridi)", { tur: "bosta" }, true],
  ["Boşta", { tur: "bosta" }],
  [
    "Çalışıyor",
    {
      tur: "calisiyor",
      kim: { ajan: "claude", ad: "Uygulayıcı" },
      adimlar: [{ kimlik: "1", tur: "komut", ne: "12 testi çalıştır", kod: null, biter: false }],
      baslik: "",
      programlar: [],
      ...KIMDEN,
    },
  ],
  [
    "Düşünüyor",
    {
      tur: "dusunuyor",
      kim: { ajan: "claude", ad: "Planlayıcı" },
      adimlar: [{ kimlik: "1", tur: "oku", ne: "odev.docx", kod: null, biter: true }],
      baslik: "",
      programlar: [],
      ...KIMDEN,
    },
  ],
  [
    "Bilgisayarı kullanıyor",
    {
      tur: "dusunuyor",
      kim: { ajan: "gemini", ad: null },
      adimlar: [{ kimlik: "1", tur: "bilgisayar", ne: "chrome · Ara", kod: null, biter: true }],
      baslik: "",
      programlar: ["chrome"],
      ...KIMDEN,
    },
  ],
  [
    "Bitti",
    { tur: "bitti", kim: { ajan: "claude", ad: null }, baslik: "12 test geçti", oturum: "" },
  ],
  ["Hata", { tur: "hata", kim: { ajan: "codex", ad: null }, neden: "kapandi", oturum: "" }],
];
const IZIN: AdaProps["icerik"] = {
  tur: "izin",
  oturum: "ornek",
  kim: { ajan: "codex", ad: null },
  proje: "Odyssey",
  baslik: "Geri tuşu derse dönerken konumu kaybediyor",
  anMs: 0,
  baskaBekleyen: 0,
  istek: {
    kimlik: "ornek",
    parmakIzi: "ornek",
    arac: "commandExecution",
    hedef: "pytest tests/test_geri_tusu.py -q",
    adim: null,
    yikici: false,
  },
};

const hicbirSey = () => {};

export function AdaDurumlari() {
  const ada = (icerik: AdaProps["icerik"], serit = false, acik = false) => (
    <div className="ada-alan">
      <Ada
        icerik={icerik}
        acik={acik}
        serit={serit}
        onayVerilebilir
        karakter="sakin"
        simdiMs={SIMDI}
        onSohbet={hicbirSey}
        onYanit={hicbirSey}
      />
    </div>
  );
  return (
    <main className="ada-pano">
      <figure className="genis">
        <div className="ada-masa">{ada(IZIN)}</div>
        <figcaption>Onay bekliyor (açık hâl)</figcaption>
      </figure>
      <figure className="genis">
        <div className="ada-masa">{ada(ACIK, false, true)}</div>
        <figcaption>Çalışıyor (üzerine gelince)</figcaption>
      </figure>
      {DURUMLAR.map(([ad, icerik, serit]) => (
        <figure key={ad}>
          <div className="ada-masa">{ada(icerik, serit)}</div>
          <figcaption>{ad}</figcaption>
        </figure>
      ))}
    </main>
  );
}
