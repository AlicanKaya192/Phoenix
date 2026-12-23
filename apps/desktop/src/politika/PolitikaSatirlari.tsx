import { useContext } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { useHafizaMetinleri } from "../hafiza/metinler";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { PolitikaBaglami, SAGLAYICILAR, useKilitler } from "./kilitler";
import { usePolitikaMetinleri } from "./metinler";

/** The providers whose agents may work; drawn only where some may not. */
export function IzinliSaglayicilar() {
  const politika = useContext(PolitikaBaglami);
  const { saglayici } = useKilitler();
  const m = usePolitikaMetinleri();
  if (!politika || saglayici === null) {
    return null;
  }
  return (
    <Satir ad={m.izinliSaglayicilar} kilit={saglayici}>
      {SAGLAYICILAR.filter((ajan) => politika.limits.providers.includes(ajan)).map((ajan) => (
        <span key={ajan} className="pill">
          {AJAN_ADLARI[ajan].urun}
        </span>
      ))}
    </Satir>
  );
}

interface PolitikaYuzeyleriProps {
  /** The design also draws what is allowed, and what this version does not have yet. */
  tumu: boolean;
}

/** What the policy file allows or closes as a whole. */
export function PolitikaYuzeyleri({ tumu }: PolitikaYuzeyleriProps) {
  const kilitler = useKilitler();
  const m = usePolitikaMetinleri();
  const { sayfalar } = useAyarMetinleri();
  const hafiza = useHafizaMetinleri();
  const mcp = { ad: sayfalar.mcp, kilit: kilitler.mcp, izin: m.izinVerirMcp, acik: true };
  const yuzeyler = tumu
    ? [
        { ad: m.uzakErisim, kilit: kilitler.uzak, izin: m.izinVerir, acik: false },
        {
          ad: sayfalar.tetikleyiciler,
          kilit: kilitler.tetikleyici,
          izin: m.izinVerir,
          acik: false,
        },
        { ad: m.rutinler, kilit: kilitler.rutin, izin: m.izinVerir, acik: false },
        mcp,
        { ad: sayfalar.eklentiler, kilit: kilitler.eklenti, izin: m.izinVerir, acik: true },
      ]
    : [
        mcp,
        { ad: m.sohbetTasima, kilit: kilitler.tasima, izin: m.izinVerir, acik: false },
        { ad: m.vaultAjanlara, kilit: kilitler.vault, izin: m.izinVerir, acik: false },
        { ad: hafiza.kullan, kilit: kilitler.hafiza, izin: m.izinVerir, acik: false },
      ].filter(({ kilit }) => kilit !== null);
  if (yuzeyler.length === 0) {
    return null;
  }
  return (
    <Grup baslik={m.yuzeyler}>
      {yuzeyler.map(({ ad, kilit, izin, acik }) => (
        <Satir key={ad} ad={ad} aciklama={izin} kilit={kilit}>
          <Anahtar acik={kilit === null && acik} etiket={ad} />
        </Satir>
      ))}
    </Grup>
  );
}
