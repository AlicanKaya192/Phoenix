import { useEffect, useMemo, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { kisaSayi } from "../ortak/sayi";
import type { PhoneAnswer } from "../protokol/uretilen/PhoneAnswer";
import { kullanimOzeti } from "./kullanim";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

type Sure = "bugun" | "hafta";
type Kayit = Extract<PhoneAnswer, { kind: "statistics" }>;

const GUN_MS = 24 * 3600 * 1000;

function basi(sure: Sure, simdi: number): number {
  const gun = new Date(simdi);
  gun.setHours(0, 0, 0, 0);
  return sure === "bugun" ? gun.getTime() : gun.getTime() - 6 * GUN_MS;
}

/** What the agents used, as the computer has it on record (v3.py `phone_stats`). */
export function Istatistikler({ bilgisayar }: { bilgisayar: Bilgisayar }) {
  const m = useMobilMetinleri();
  const { cagir, hat, sohbetler } = bilgisayar;
  const [sure, setSure] = useState<Sure>("bugun");
  const [okunan, setOkunan] = useState<{ kayit: Kayit; aralik: [number, number] } | null>(null);
  const [hata, setHata] = useState(false);
  const bagli = hat === "connected";

  useEffect(() => {
    if (!bagli) {
      return;
    }
    let gecerli = true;
    const simdi = Date.now();
    const from_ms = basi(sure, simdi);
    setHata(false);
    cagir({ do: "statistics", from_ms }).then(
      (kayit) => {
        if (gecerli && kayit.kind === "statistics") {
          setOkunan({ kayit, aralik: [from_ms, simdi] });
        }
      },
      () => gecerli && setHata(true),
    );
    return () => {
      gecerli = false;
    };
  }, [cagir, bagli, sure]);

  const ozet = useMemo(
    () =>
      okunan &&
      kullanimOzeti(okunan.kayit.turns, okunan.kayit.decisions, sohbetler ?? [], okunan.aralik),
    [okunan, sohbetler],
  );
  const enYuksek = Math.max(1, ...(ozet?.sutunlar ?? []));
  return (
    <>
      <fieldset className="mbl-secim" aria-label={m.istatistik}>
        {(["bugun", "hafta"] as const).map((aday) => (
          <button
            key={aday}
            type="button"
            aria-pressed={aday === sure}
            onClick={() => setSure(aday)}
          >
            {m[aday]}
          </button>
        ))}
      </fieldset>
      {hata && (
        <p className="mbl-hata" role="alert">
          {m.okunamadi}
        </p>
      )}
      {ozet && (
        <>
          <section className="mbl-kart">
            <span className="faint">{m.buguntoken}</span>
            <b className="mbl-buyuk">{kisaSayi(ozet.token)}</b>
            <div className="mbl-sutunlar" aria-hidden="true">
              {ozet.sutunlar.map((deger, sira) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: a bar is its place
                <i key={sira} style={{ height: `${Math.max(4, (deger / enYuksek) * 100)}%` }} />
              ))}
            </div>
          </section>
          <dl className="mbl-uc">
            {(
              [
                [ozet.sohbet, m.oturum],
                [ozet.onay, m.onay],
                [ozet.ret, m.ret],
              ] as const
            ).map(([sayi, ad]) => (
              <div key={ad}>
                <dt>{ad}</dt>
                <dd>{sayi}</dd>
              </div>
            ))}
          </dl>
          {ozet.ajanlar.length > 0 && (
            <section className="mbl-grup">
              <h2>{m.ajanlaraGore}</h2>
              <ul className="mbl-liste mbl-ajanlar">
                {ozet.ajanlar.map(({ ajan, token }) => (
                  <li key={ajan}>
                    <AjanLogosu tur={ajan} boyut={26} halka="var(--surface)" />
                    <span className="mbl-genis">{AJAN_ADLARI[ajan].ad}</span>
                    <span className="mono">{kisaSayi(token)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
