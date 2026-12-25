import { useState } from "react";
import type { Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { KolPaneli } from "./KolPaneli";
import { type Kol, KolBaglami, type KolHali } from "./kollar";
import { KolSeridi } from "./parcalar";

const TEST: Kol = { kimlik: "test", baslik: "Konum testlerini yaz" };
const BELGE: Kol = { kimlik: "belge", baslik: "Belgeyi güncelle" };
const TASIMA: Kol = { kimlik: "tasima", baslik: "Eski kayıtları taşıyan betik" };
const HALLER = new Map<string, KolHali>([
  [TEST.kimlik, "calisiyor"],
  [BELGE.kimlik, "bitti"],
  [TASIMA.kimlik, "onay"],
]);
const KOLLAR = [TEST, BELGE, TASIMA];

const SOHBET: Oge[] = [
  {
    tur: "kullanici",
    kimlik: 1,
    metin: "Konum düzeltmesini bitir: testleri, belgeyi ve eski kayıtların taşınmasını da yap.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: veri.MODEL,
    parcalar: [
      { tur: "metin", metin: "Üç iş birbirini beklemiyor, her birini ayrı bir iş koluna verdim." },
      ...KOLLAR.map((kol) => ({ tur: "kol" as const, kol })),
    ],
  },
  { tur: "kolCevabi", kimlik: 3, baslik: BELGE.baslik },
  {
    tur: "ajan",
    kimlik: 4,
    ajan: "claude",
    alt: veri.MODEL,
    parcalar: [{ tur: "metin", metin: "Belge hazır. Öteki ikisi sürüyor." }],
  },
];

const KONUSMA: Oge[] = [
  {
    tur: "kolGorevi",
    kimlik: 1,
    gorev:
      "tests/test_konum.py dosyasına üç test yaz: satır, kaydırma ve ders değişince silinme. Başka dosyaya dokunma. Üçü de geçince bitti.",
  },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: veri.MODEL,
    parcalar: [
      { tur: "metin", metin: "Satır ve kaydırma testleri geçiyor. Üçüncüsünü yazıyorum." },
    ],
  },
];

/** Threads of a chat: their rows in it, the strip above the composer, and one that is open. */
export function KolTasarimi() {
  const m = useSohbetMetinleri();
  const [metin, setMetin] = useState("");
  const [acik, setAcik] = useState<string | null>(TEST.kimlik);
  const hal = ({ kimlik }: Kol) => HALLER.get(kimlik) ?? "bitti";
  return (
    <KolBaglami value={{ hal, ac: setAcik, acik }}>
      <Cerceve
        kenar={
          <KenarCubugu
            proje={veri.PROJE}
            gruplar={veri.OTURUM_GRUPLARI}
            seciliKimlik={veri.SECILI_OTURUM}
            ajanOzeti={veri.AJAN_OZETI}
            telefonBagli
          />
        }
      >
        <SohbetEkrani
          ust={<UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude"]} />}
          yazmaKutusu={
            <YazmaKutusu
              metin={metin}
              onMetin={setMetin}
              onGonder={() => {}}
              ipucu={m.ipucu(veri.PROJE.ad)}
              baglam={veri.BAGLAM}
              model={veri.MODEL}
              cip={null}
              ust={<KolSeridi kollar={KOLLAR} />}
            />
          }
        >
          <Akis ogeler={SOHBET} />
        </SohbetEkrani>
        {acik !== null && (
          <KolPaneli
            kollar={KOLLAR.map((kol) => ({ kol, hal: hal(kol) }))}
            secili={acik}
            onSec={setAcik}
            onKapat={() => setAcik(null)}
            onDurdur={() => {}}
            onGonder={async () => {}}
          >
            <Akis ogeler={KONUSMA} />
          </KolPaneli>
        )}
      </Cerceve>
    </KolBaglami>
  );
}
