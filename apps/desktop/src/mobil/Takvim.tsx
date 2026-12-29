import { useContext, useLayoutEffect, useMemo, useRef } from "react";
import { DilBaglami } from "../dil/dil";
import { kisaSayi } from "../ortak/sayi";
import { SEVIYE, seviyeleyici, takvimHaftalari } from "./kullanim";
import { useMobilMetinleri } from "./metinler";

/** Half a year, which is wider than any phone. */
const EN_AZ_HAFTA = 26;
/** Every other day is named; there is no room for all. */
const ADSIZ = 1;

interface TakvimProps {
  /** The tokens of the days, by their beginning. */
  gunler: ReadonlyMap<number, number>;
  ilk: number;
  bugun: number;
  secilen: number;
  onSec: (gun: number) => void;
}

/** Each day a square, a week a column; the more was used, the stronger its colour. */
export function Takvim({ gunler, ilk, bugun, secilen, onSec }: TakvimProps) {
  const m = useMobilMetinleri();
  const dil = useContext(DilBaglami);
  const kaydir = useRef<HTMLDivElement>(null);
  const haftalar = useMemo(() => takvimHaftalari(ilk, bugun, EN_AZ_HAFTA), [ilk, bugun]);
  const seviye = useMemo(() => seviyeleyici(gunler), [gunler]);
  const yazi = useMemo(
    () => ({
      gun: new Intl.DateTimeFormat(dil, { weekday: "long", day: "numeric", month: "long" }),
      ay: new Intl.DateTimeFormat(dil, { month: "short" }),
      haftaGunu: new Intl.DateTimeFormat(dil, { weekday: "short" }),
    }),
    [dil],
  );

  // The last weeks are the ones looked for.
  // biome-ignore lint/correctness/useExhaustiveDependencies: more weeks move the end
  useLayoutEffect(() => {
    const kutu = kaydir.current;
    if (kutu) {
      kutu.scrollLeft = kutu.scrollWidth;
    }
  }, [haftalar]);

  /** The month's name stands over the week that brings its first day. */
  const ayAdi = (hafta: readonly (number | null)[]): string => {
    const ayinIlki = hafta.find((gun) => gun !== null && new Date(gun).getDate() === 1);
    return ayinIlki ? yazi.ay.format(ayinIlki) : "";
  };

  return (
    <div className="mbl-takvim">
      <h2>{m.gunluk}</h2>
      <div className="mbl-takvim-govde">
        <div className="mbl-hafta mbl-hafta-adlari" aria-hidden="true">
          <span />
          {haftalar[0]?.map((gun, sira) => (
            <span key={gun}>{sira % 2 === ADSIZ || !gun ? "" : yazi.haftaGunu.format(gun)}</span>
          ))}
        </div>
        <div className="mbl-haftalar" ref={kaydir}>
          {haftalar.map((hafta) => (
            <div key={hafta[0]} className="mbl-hafta">
              <span aria-hidden="true">{ayAdi(hafta)}</span>
              {hafta.map((gun, sira) =>
                gun === null ? (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a day to come is its place
                  <i key={sira} />
                ) : (
                  <button
                    key={gun}
                    type="button"
                    className="mbl-kare"
                    data-seviye={seviye(gunler.get(gun) ?? 0)}
                    aria-pressed={gun === secilen}
                    aria-label={`${yazi.gun.format(gun)}: ${kisaSayi(gunler.get(gun) ?? 0)} ${m.token}`}
                    onClick={() => onSec(gun)}
                  />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mbl-olcek" aria-hidden="true">
        {m.az}
        {Array.from({ length: SEVIYE + 1 }, (_, sira) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a shade is its place
          <i key={sira} data-seviye={sira} />
        ))}
        {m.cok}
      </div>
    </div>
  );
}
