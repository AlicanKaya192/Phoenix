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
import { ProjesizKutusu } from "./ProjesizKutusu";

// v5b.py `projesiz` and `projesiz_calisma`.

const hicbirSey = () => {};
const SIMDI = new Date(2026, 11, 18, 15, 0);
const YOL =
  "C:\\Users\\Kullanıcı\\AppData\\Local\\Temp\\phoenix-session-5f1d0c7a9be24e6c8a3b7d2e4f901c6b";
const BASLIK = "notlar.csv içindeki tekrarları ayıkla";

const ONERILER: Oneri[] = [
  {
    kimlik: "surum",
    baslik: "2.1.0 sürüm notu ve etiket",
    ajan: "codex",
    neden: "unfinished",
    sonMs: new Date(2026, 11, 17, 18, 40).getTime(),
  },
  {
    kimlik: "mac",
    baslik: "Mac derlemesi CI'da düşüyor",
    ajan: "claude",
    neden: "failed",
    sonMs: new Date(2026, 11, 12, 9, 30).getTime(),
  },
  {
    kimlik: "soru",
    baslik: "Soru kalitesi denetimi",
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

const PROJESIZ_GRUPLAR: SatirGrubu[] = veri.OTURUM_GRUPLARI.map((grup) =>
  grup.grup === "bugun"
    ? {
        ...grup,
        satirlar: [
          { kimlik: "projesiz", baslik: BASLIK, ajanlar: ["claude"], rozet: null },
          ...grup.satirlar,
        ],
      }
    : grup,
);

/** A new session without a project, or one whose agent reached out of its folder. */
export function ProjesizTasarimi({ calisma = false }: { calisma?: boolean }) {
  const m = useSohbetMetinleri();
  const { projesiz, geciciKlasor } = useProjesizMetinleri();
  const yer = `${projesiz} · ${geciciKlasor}`;
  return (
    <Cerceve
      kenar={
        <KenarCubugu
          proje={veri.PROJE}
          projesiz
          gruplar={calisma ? PROJESIZ_GRUPLAR : veri.OTURUM_GRUPLARI}
          seciliKimlik={calisma ? "projesiz" : null}
          ajanOzeti={veri.AJAN_OZETI}
          telefonBagli
        />
      }
    >
      <SohbetEkrani
        ust={
          <UstSerit
            baslik={calisma ? BASLIK : m.yeniOturum}
            dal={null}
            projesizYeri={calisma ? yer : undefined}
            ajanlar={calisma ? ["claude"] : []}
          />
        }
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={hicbirSey}
            onEkle={hicbirSey}
            ipucu={m.ipucu(yer)}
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
          <>
            <ProjesizKutusu
              klasor={{ durum: "hazir", yol: YOL }}
              proje={veri.PROJE.ad}
              ajanOlmaz={false}
              onProjede={hicbirSey}
              onYenidenDene={hicbirSey}
            />
            <OnerilenOturumlar oneriler={ONERILER} onSurdur={hicbirSey} simdi={SIMDI} />
          </>
        )}
      </SohbetEkrani>
    </Cerceve>
  );
}
