import { useCallback, useEffect, useState } from "react";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { useKayitliEk } from "./ekAyar";
import type { EkKabugu } from "./kabuk";
import { useEkMetinleri } from "./metinler";
import "../rutin/rutin.css";
import "./adaEk.css";

/** What the island shows beside the agents (v4c.py `ada_kaynaklar`); all of it comes turned off. */
export function EkAyarlari({ kabuk }: { kabuk: Pick<EkKabugu, "programlar"> }) {
  const { ayar: m } = useEkMetinleri();
  const [ayar, degistir] = useKayitliEk();
  const [soruyor, setSoruyor] = useState<"pano" | "bildirimler" | null>(null);
  const pencere =
    soruyor &&
    {
      pano: { baslik: m.uyari.panoBaslik, ne: m.uyari.panoNe, koruma: m.uyari.panoKoruma },
      bildirimler: {
        baslik: m.uyari.bildirimBaslik,
        ne: m.uyari.bildirimNe,
        koruma: m.uyari.bildirimKoruma,
      },
    }[soruyor];
  return (
    <>
      <Grup baslik={m.grup}>
        <Satir ad={m.bildirimler} aciklama={m.bildirimlerAciklama}>
          <Anahtar
            acik={ayar.bildirimler}
            etiket={m.bildirimler}
            onDegistir={(acik) =>
              acik ? setSoruyor("bildirimler") : degistir({ bildirimler: false })
            }
          />
        </Satir>
        {ayar.bildirimler && (
          <>
            <Programlar
              kabuk={kabuk}
              secilen={ayar.programlar}
              onSec={(programlar) => degistir({ programlar })}
            />
            <Satir ad={m.metniGizle} aciklama={m.metniGizleAciklama}>
              <Anahtar
                acik={ayar.metniGizle}
                etiket={m.metniGizle}
                onDegistir={(metniGizle) => degistir({ metniGizle })}
              />
            </Satir>
          </>
        )}
        <Satir ad={m.pano} aciklama={m.panoAciklama}>
          <Anahtar
            acik={ayar.pano}
            etiket={m.pano}
            onDegistir={(acik) => (acik ? setSoruyor("pano") : degistir({ pano: false }))}
          />
        </Satir>
        <Satir ad={m.yapilacaklar} aciklama={m.yapilacaklarAciklama}>
          <Anahtar
            acik={ayar.yapilacaklar}
            etiket={m.yapilacaklar}
            onDegistir={(yapilacaklar) => degistir({ yapilacaklar })}
          />
        </Satir>
      </Grup>
      {soruyor && pencere && (
        <RutinPenceresi
          simge={soruyor === "pano" ? "copy" : "info"}
          baslik={pencere.baslik}
          onKapat={() => setSoruyor(null)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 pri"
              onClick={() => {
                degistir({ [soruyor]: true });
                setSoruyor(null);
              }}
            >
              {m.uyari.ac}
            </button>
          }
        >
          <p className="rtn-ne">{pencere.ne}</p>
          <div className="rtn-koruma">
            {pencere.koruma.map((koruma) => (
              <div key={koruma}>
                <Simge ad="check" boyut={14} kalinlik={2} />
                <span>{koruma}</span>
              </div>
            ))}
          </div>
        </RutinPenceresi>
      )}
    </>
  );
}

interface ProgramlarProps {
  kabuk: Pick<EkKabugu, "programlar">;
  secilen: readonly string[];
  onSec: (programlar: string[]) => void;
}

/** The programs that call now, and those the user picked before. */
function Programlar({ kabuk, secilen, onSec }: ProgramlarProps) {
  const { ayar: m } = useEkMetinleri();
  /** `undefined` until the system has answered. */
  const [olanlar, setOlanlar] = useState<string[] | null | undefined>(undefined);
  const bak = useCallback(() => {
    kabuk
      .programlar()
      .then(setOlanlar)
      .catch((hata: unknown) => {
        console.error("phoenix: the programs with notifications are not known", hata);
        setOlanlar(null);
      });
  }, [kabuk]);
  useEffect(bak, [bak]);
  const adlar = [...new Set([...secilen, ...(olanlar ?? [])])].sort((a, b) => a.localeCompare(b));
  const durum = olanlar === null ? m.izinYok : olanlar && adlar.length === 0 ? m.programYok : null;
  return (
    <div className="ek-programlar">
      {adlar.map((ad) => (
        <Satir key={ad} ad={ad}>
          <Anahtar
            acik={secilen.includes(ad)}
            etiket={ad}
            onDegistir={(acik) =>
              onSec(acik ? [...secilen, ad] : secilen.filter((biri) => biri !== ad))
            }
          />
        </Satir>
      ))}
      {durum && <p className="help">{durum}</p>}
      <div>
        <IkincilDugme simge="yenile" simgeBoyutu={14} onClick={bak}>
          {m.yenile}
        </IkincilDugme>
      </div>
    </div>
  );
}
