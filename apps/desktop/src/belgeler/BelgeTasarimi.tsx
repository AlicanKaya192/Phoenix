import { useState } from "react";
import { BelgePaneli } from "../belge/BelgePaneli";
import type { Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { BelgeBaglami } from "./belgeler";
import { useBelgelerMetinleri } from "./metinler";

const BASLIK = "Atölye aletleri";
const ILK = `# Atölye aletleri

Oyuncu her bölümde bir alet açar. Sıra, bölümün zorluğuna göre değişir.

## Alet listesi

| No | Alet | Ne yapar | Öncelik |
| --- | --- | --- | --- |
| 1 | Işık masası | Filigranı gösterir | İlk |
| 2 | Kumpas | Kalınlığı ölçer | İlk |
| 3 | Mor ışık | Sonradan yazılanı belli eder | Sonraki |
| 4 | Damga defteri | Örneklerle karşılaştırır | Belki |

## Açık kalanlar

- Kumpasın sesi
- Işık masasının açılışı
`;
const SECENEKLER = [{ column: "Öncelik", options: ["İlk", "Sonraki", "Belki"] }];
const PARAGRAF = "Oyuncu her bölümde bir alet açar. Sıra, bölümün zorluğuna göre değişir.";

const SOHBET: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Atölyedeki aletleri öncelikleriyle bir belgeye yaz." },
  {
    tur: "ajan",
    kimlik: 2,
    ajan: "claude",
    alt: veri.MODEL,
    parcalar: [
      { tur: "belge", kimlik: "b1", baslik: BASLIK, degisti: false },
      { tur: "metin", metin: "Dört alet var; önceliği tabloda kendin değiştirebilirsin." },
    ],
  },
];

/** A document of the agent's beside the chat; with `secili`, a part of it is picked. */
export function BelgeTasarimi({ secili = false }: { secili?: boolean }) {
  const m = useSohbetMetinleri();
  const { kapat } = useBelgelerMetinleri();
  const [metin, setMetin] = useState("");
  const [belge, setBelge] = useState(ILK);
  const [acik, setAcik] = useState<string | null>("b1");
  const bas = ILK.indexOf(PARAGRAF);
  return (
    <BelgeBaglami value={{ acik, ac: setAcik }}>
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
            />
          }
        >
          <Akis ogeler={SOHBET} />
        </SohbetEkrani>
        {acik !== null && (
          <BelgePaneli
            ad="belge"
            baslik={BASLIK}
            kapatma={kapat}
            onKapat={() => setAcik(null)}
            metin={belge}
            yorum={{ ajan: "claude", onGonder: async () => {} }}
            duzenleme={{ secenekler: SECENEKLER, onKaydet: async (yeni) => setBelge(yeni) }}
            ilkSecim={
              secili
                ? {
                    blok: PARAGRAF,
                    metin: PARAGRAF,
                    yer: {
                      bas,
                      son: bas + PARAGRAF.length,
                      tur: "p",
                      metin: PARAGRAF,
                      kacinci: 0,
                    },
                  }
                : undefined
            }
          />
        )}
      </Cerceve>
    </BelgeBaglami>
  );
}
