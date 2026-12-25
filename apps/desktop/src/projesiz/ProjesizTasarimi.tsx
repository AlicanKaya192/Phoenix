import { useAnaMenuMetinleri } from "../anaMenu/metinler";
import type { Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu, type SatirGrubu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { DosyaEkleBaglami } from "./KlasorDisiKarti";
import { useProjesizMetinleri } from "./metinler";
import { type Oneri, OnerilenOturumlar } from "./OnerilenOturumlar";
import { SohbetAcilisi } from "./SohbetAcilisi";

// v5b.py `projesiz` and `projesiz_calisma`.

const hicbirSey = () => {};
const SIMDI = new Date(2026, 11, 18, 15, 0);
const YOL =
  "C:\\Users\\Kullanıcı\\AppData\\Local\\Temp\\phoenix-session-5f1d0c7a9be24e6c8a3b7d2e4f901c6b";
const BASLIK = "notlar.csv içindeki tekrarları ayıkla";

const ONERILER: Oneri[] = [
  {
    kimlik: "yemek",
    baslik: "Haftalık yemek planı",
    ajan: "claude",
    neden: "unfinished",
    sonMs: new Date(2026, 11, 17, 18, 40).getTime(),
  },
  {
    kimlik: "sunum",
    baslik: "Sunum için açılış cümleleri",
    ajan: "claude",
    neden: "failed",
    sonMs: new Date(2026, 11, 12, 9, 30).getTime(),
  },
  {
    kimlik: "kitap",
    baslik: "Kitap önerileri",
    ajan: "local",
    neden: "message_waiting",
    sonMs: new Date(2026, 11, 17, 16, 12).getTime(),
  },
];

const CALISMA: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin:
      "Eklediğim notlar.csv dosyasında tekrar eden satırları bul, temiz hâlini ayrı dosyaya yaz. README'deki biçime de bak.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: "Opus 5.5 · çalışıyor",
    parcalar: [
      {
        tur: "araclar",
        araclar: [
          {
            kimlik: "t1",
            ad: "Read",
            girdi: { file_path: "notlar.csv" },
            bitti: true,
            hatali: false,
            ozet: "412 satır okundu",
          },
          {
            kimlik: "t2",
            ad: "Write",
            girdi: { file_path: "notlar-tekil.csv" },
            bitti: true,
            hatali: false,
            ozet: "oluşturuldu",
          },
        ],
        sureMs: 3_000,
      },
      {
        tur: "metin",
        metin:
          "412 satırın 37'si tekrar ediyor; tekil hâlini geçici klasöre `notlar-tekil.csv` olarak yazdım.",
      },
      {
        tur: "klasorDisi",
        arac: "Read",
        girdi: { file_path: "C:\\Users\\Kullanıcı\\code\\odyssey\\README.md" },
      },
    ],
  },
];

const GRUPLAR: SatirGrubu[] = [
  {
    grup: "bugun",
    satirlar: [{ kimlik: "projesiz", baslik: BASLIK, ajanlar: ["claude"], rozet: null }],
  },
];

/** A new session without a project, or one whose agent reached out of its folder. */
export function ProjesizTasarimi({ calisma = false }: { calisma?: boolean }) {
  const m = useSohbetMetinleri();
  const { sohbet } = useAnaMenuMetinleri();
  const { yeniSohbet } = useProjesizMetinleri();
  return (
    <Cerceve
      kip="sohbet"
      kenar={
        <KenarCubugu
          kip="sohbet"
          proje={veri.PROJE}
          gruplar={GRUPLAR}
          seciliKimlik={calisma ? "projesiz" : null}
          ajanOzeti={veri.AJAN_OZETI}
          telefonBagli
        />
      }
    >
      <SohbetEkrani
        acilis={
          !calisma && <OnerilenOturumlar oneriler={ONERILER} onSurdur={hicbirSey} simdi={SIMDI} />
        }
        ust={
          <UstSerit
            baslik={calisma ? BASLIK : yeniSohbet}
            dal={null}
            odasiz
            ajanlar={calisma ? ["claude"] : []}
          />
        }
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={hicbirSey}
            onEkle={hicbirSey}
            ipucu={m.ipucu(sohbet)}
            baglam={calisma ? veri.BAGLAM : null}
            model={veri.MODEL}
            cip={null}
          />
        }
      >
        {calisma ? (
          <DosyaEkleBaglami value={hicbirSey}>
            <Akis ogeler={CALISMA} />
          </DosyaEkleBaglami>
        ) : (
          <SohbetAcilisi
            klasor={{ durum: "hazir", yol: YOL }}
            ajanOlmaz={null}
            onYenidenDene={hicbirSey}
          />
        )}
      </SohbetEkrani>
    </Cerceve>
  );
}
