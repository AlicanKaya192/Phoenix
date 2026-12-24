import { Ada, type AdaProps } from "./Ada";
import "./ada.css";

/** The design's sample states (v3b.py `island_board`), for the design-data mode only. */
const KIMDEN = { oturum: "ornek", calisan: 1 };
const SIMDI = 42_000;
const DURUMLAR: [ad: string, icerik: AdaProps["icerik"], serit?: boolean][] = [
  ["Gizli (uyandırma şeridi)", { tur: "bosta" }, true],
  ["Boşta", { tur: "bosta" }],
  [
    "Çalışıyor",
    {
      tur: "calisiyor",
      kim: { ajan: "claude", ad: "Uygulayıcı" },
      hedef: "pytest · 7 / 12 test",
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
      arac: 3,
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
      arac: 3,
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
  const ada = (icerik: AdaProps["icerik"], serit = false) => (
    <div className="ada-alan">
      <Ada
        icerik={icerik}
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
      {DURUMLAR.map(([ad, icerik, serit]) => (
        <figure key={ad}>
          <div className="ada-masa">{ada(icerik, serit)}</div>
          <figcaption>{ad}</figcaption>
        </figure>
      ))}
    </main>
  );
}
