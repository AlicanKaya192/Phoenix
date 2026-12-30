import { useEffect, useMemo, useState } from "react";
import { DonemOzeti } from "./DonemOzeti";
import { GunDetayi } from "./GunDetayi";
import { ajaniBulan, arasi, gunBasi, gunlukToken, type Kayitlar } from "./kullanim";
import { useMobilMetinleri } from "./metinler";
import { Takvim } from "./Takvim";
import type { Bilgisayar } from "./useBilgisayar";

interface IstatistiklerProps {
  bilgisayar: Bilgisayar;
  onAc: (kimlik: string) => void;
}

/** What the agents used: day by day, the day that is touched, and a period as a whole. */
export function Istatistikler({ bilgisayar, onAc }: IstatistiklerProps) {
  const m = useMobilMetinleri();
  const { cagir, hat, sohbetler } = bilgisayar;
  const [bugun] = useState(() => gunBasi(Date.now()));
  const [kayitlar, setKayitlar] = useState<Kayitlar | null>(null);
  const [secilen, setSecilen] = useState(bugun);
  const [hata, setHata] = useState(false);
  const bagli = hat === "connected";

  useEffect(() => {
    if (!bagli) {
      return;
    }
    let gecerli = true;
    setHata(false);
    cagir({ do: "statistics", from_ms: 0 }).then(
      (cevap) => {
        if (gecerli && cevap.kind === "statistics") {
          setKayitlar({ turlar: cevap.turns, kararlar: cevap.decisions });
        }
      },
      () => gecerli && setHata(true),
    );
    return () => {
      gecerli = false;
    };
  }, [cagir, bagli]);

  const gunler = useMemo(() => gunlukToken(kayitlar?.turlar ?? []), [kayitlar]);
  const ajaniBul = useMemo(() => ajaniBulan(sohbetler ?? []), [sohbetler]);
  const gunun = useMemo(
    () => kayitlar && arasi(kayitlar, secilen, gunBasi(secilen, 1)),
    [kayitlar, secilen],
  );
  if (!kayitlar || !gunun) {
    return hata ? (
      <p className="mbl-hata" role="alert">
        {m.okunamadi}
      </p>
    ) : (
      <p className="mbl-ortada" role="status">
        {bagli ? m.okunuyor : m.araniyor}
      </p>
    );
  }
  const ilk = Math.min(bugun, ...gunler.keys());
  return (
    <>
      <section className="mbl-kart mbl-gunler">
        <Takvim gunler={gunler} ilk={ilk} bugun={bugun} secilen={secilen} onSec={setSecilen} />
        <GunDetayi
          gun={secilen}
          ilk={ilk}
          bugun={bugun}
          kayitlar={gunun}
          ajaniBul={ajaniBul}
          sohbetler={sohbetler ?? []}
          onGun={setSecilen}
          onAc={onAc}
        />
      </section>
      <DonemOzeti kayitlar={kayitlar} bugun={bugun} ilk={ilk} ajaniBul={ajaniBul} />
    </>
  );
}
