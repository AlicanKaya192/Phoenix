import { useContext, useMemo } from "react";
import { DilBaglami } from "../dil/dil";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { Simge } from "../ortak/Simge";
import { kisaSayi } from "../ortak/sayi";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { type AjaniBul, gunBasi, type Kayitlar, kullanimOzeti } from "./kullanim";
import { ModelListesi } from "./ModelListesi";
import { useMobilMetinleri } from "./metinler";

/** The hours that are written below the bars. */
const YAZILAN_SAATLER = ["00", "06", "12", "18", "24"];
/** A bar that is there at all is seen. */
const EN_KISA = 4;

interface GunDetayiProps {
  gun: number;
  ilk: number;
  bugun: number;
  /** What was done on that day. */
  kayitlar: Kayitlar;
  ajaniBul: AjaniBul;
  sohbetler: readonly SessionSummary[];
  onGun: (gun: number) => void;
  onAc: (kimlik: string) => void;
}

/** One day: how much, at which hours, with which models and in which chats. */
export function GunDetayi({
  gun,
  ilk,
  bugun,
  kayitlar,
  ajaniBul,
  sohbetler,
  onGun,
  onAc,
}: GunDetayiProps) {
  const m = useMobilMetinleri();
  const dil = useContext(DilBaglami);
  const ozet = useMemo(() => kullanimOzeti(kayitlar, ajaniBul), [kayitlar, ajaniBul]);
  const tarih = new Intl.DateTimeFormat(dil, { weekday: "long", day: "numeric", month: "long" });
  const gorunen = ozet.sohbetler.flatMap(({ kimlik, token }) => {
    const sohbet = sohbetler.find(({ session_id }) => session_id === kimlik);
    return sohbet ? [{ sohbet, token }] : [];
  });
  const gizli = ozet.sohbetler.length - gorunen.length;
  const enYuksek = Math.max(1, ...ozet.saatler);
  const bos = ozet.tur === 0 && ozet.onay + ozet.ret === 0;
  return (
    <div className="mbl-gun">
      <div className="mbl-gun-bas">
        <button
          type="button"
          className="ibtn mbl-geri"
          aria-label={m.oncekiGun}
          disabled={gun <= ilk}
          onClick={() => onGun(gunBasi(gun, -1))}
        >
          <Simge ad="chevr" boyut={18} />
        </button>
        <h3 aria-live="polite">
          {gun === bugun ? `${m.bugun}, ` : ""}
          {tarih.format(gun)}
        </h3>
        <button
          type="button"
          className="ibtn"
          aria-label={m.sonrakiGun}
          disabled={gun >= bugun}
          onClick={() => onGun(gunBasi(gun, 1))}
        >
          <Simge ad="chevr" boyut={18} />
        </button>
      </div>
      {bos ? (
        <p className="mbl-gun-bos">{m.gunBos}</p>
      ) : (
        <>
          <p className="mbl-gun-token">
            <b>{kisaSayi(ozet.token)}</b> {m.token}
          </p>
          <dl className="mbl-dortlu">
            {(
              [
                [ozet.sohbetler.length, m.oturum],
                [ozet.tur, m.tur],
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
          {ozet.token > 0 && (
            <div className="mbl-saatler" aria-hidden="true">
              <div className="mbl-sutunlar">
                {ozet.saatler.map((deger, saat) => (
                  <i
                    // biome-ignore lint/suspicious/noArrayIndexKey: a bar is its hour
                    key={saat}
                    data-bos={deger === 0 || undefined}
                    style={{ height: `${Math.max(EN_KISA, (deger / enYuksek) * 100)}%` }}
                  />
                ))}
              </div>
              <div className="mbl-saat-adlari">
                {YAZILAN_SAATLER.map((saat) => (
                  <span key={saat}>{saat}</span>
                ))}
              </div>
            </div>
          )}
          <ModelListesi modeller={ozet.modeller} toplam={ozet.token} />
          {ozet.sohbetler.length > 0 && (
            <div className="mbl-gun-sohbetleri">
              <h4>{m.gununSohbetleri}</h4>
              {gorunen.map(({ sohbet, token }) => (
                <button
                  key={sohbet.session_id}
                  type="button"
                  className="mbl-gun-sohbeti"
                  onClick={() => onAc(sohbet.session_id)}
                >
                  <AjanLogosu tur={sohbet.agent ?? "claude"} boyut={24} halka="var(--surface)" />
                  <span className="mbl-kisalt">{sohbet.title}</span>
                  <span className="mbl-sayisi">{kisaSayi(token)}</span>
                  <Simge ad="chevr" boyut={14} />
                </button>
              ))}
              {gizli > 0 && <p>{m.gizliSohbet(gizli)}</p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
