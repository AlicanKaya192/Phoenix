import { useState } from "react";
import type { Oge } from "../durum/sohbet";
import { Akis } from "../sohbet/Akis";
import { Kuyruk } from "../sohbet/Kuyruk";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { AlintiAlani } from "./AlintiAlani";
import { AlintiEkleri } from "./AlintiEkleri";
import { alintiEkle, alintiliMesaj, EN_COK_ALINTI } from "./alinti";

const CEVAP = `Testlerin hepsi geçti; geri tuşu artık derse kaldığın yerden dönüyor.

- \`useKonum\` kaydırma yerini saklıyor
- Ders değişince eski yer siliniyor

\`\`\`ts
const konum = useKonum(ders.kimlik);

konum.geriYukle();
\`\`\``;

const SORU = alintiliMesaj(
  ["Testlerin hepsi geçti; geri tuşu artık derse kaldığın yerden dönüyor."],
  "Bunu telefonda da denedin mi?",
);

const OGELER: Oge[] = [
  { tur: "kullanici", kimlik: 1, metin: "Geri tuşu derse dönerken konumu kaybediyor, düzelt." },
  { tur: "ajan", kimlik: 2, ajan: "claude", alt: "", parcalar: [{ tur: "metin", metin: CEVAP }] },
  { tur: "kullanici", kimlik: 3, metin: SORU },
];

/** Quotes in a chat: one that was sent, one that waits, and the ones being written with. */
export function AlintiTasarimi() {
  const m = useSohbetMetinleri();
  const [metin, setMetin] = useState("");
  const [alintilar, setAlintilar] = useState<readonly string[]>([
    "useKonum kaydırma yerini saklıyor; ders değişince eski yer siliniyor ve sayfa başa dönüyor",
  ]);
  return (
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
        ust={<UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude", "codex"]} />}
        yazmaKutusu={
          <YazmaKutusu
            metin={metin}
            onMetin={setMetin}
            onGonder={() => {}}
            ipucu={m.ipucu(veri.PROJE.ad)}
            baglam={veri.BAGLAM}
            model={veri.MODEL}
            cip={null}
            ust={<Kuyruk mesajlar={[{ kimlik: "1", metin: SORU }]} />}
            ekler={
              alintilar.length > 0 && (
                <AlintiEkleri
                  alintilar={alintilar}
                  onCikar={(cikan) => setAlintilar(alintilar.filter((alinti) => alinti !== cikan))}
                />
              )
            }
          />
        }
      >
        <AlintiAlani
          dolu={alintilar.length >= EN_COK_ALINTI}
          alintila={(yazi) => setAlintilar(alintiEkle(alintilar, yazi))}
          yanSor={(yazi) => setAlintilar([yazi])}
        >
          <Akis ogeler={OGELER} />
        </AlintiAlani>
      </SohbetEkrani>
    </Cerceve>
  );
}
