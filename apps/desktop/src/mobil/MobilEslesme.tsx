import { useCallback, useEffect, useRef, useState } from "react";
import { Simge } from "../ortak/Simge";
import { ikiyeBol } from "../telefon/kalanSure";
import { HANE, KodKutulari } from "./KodKutulari";
import { type MobilKabuk, sorunMu } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import type { MobilMetinleri } from "./metinler/tr";
import { useKamera } from "./useKamera";

type Adim =
  | { ad: "okut" }
  | { ad: "elle" }
  | { ad: "dogrula"; kod: string; bekliyor: boolean }
  | { ad: "bagli" };

interface MobilEslesmeProps {
  kabuk: MobilKabuk;
  /** The user has seen that it is connected. */
  onBitti: () => void;
  onGeri: () => void;
}

/** From the code on the computer's screen to a line to it (v4e.py `eslesme`). */
export function MobilEslesme({ kabuk, onBitti, onGeri }: MobilEslesmeProps) {
  const m = useMobilMetinleri();
  const [adim, setAdim] = useState<Adim>({ ad: "okut" });
  const [hata, setHata] = useState<string | null>(null);

  const basla = useCallback(
    async (kod: string) => {
      setHata(null);
      try {
        setAdim({ ad: "dogrula", kod: await kabuk.eslesmeyeBasla(kod), bekliyor: false });
      } catch (sorun) {
        setHata(sorunMetni(sorun, m));
        setAdim({ ad: "elle" });
      }
    },
    [kabuk, m],
  );

  // Whoever goes back while the codes are compared has not said that they are the same.
  const soruluyor = useRef(false);
  soruluyor.current = adim.ad === "dogrula" && !adim.bekliyor;
  useEffect(
    () => () => {
      if (soruluyor.current) {
        kabuk.eslesmeyiBitir(false).catch((sorun: unknown) => {
          console.warn("phoenix: the pairing was not taken back", sorun);
        });
      }
    },
    [kabuk],
  );

  const bitir = async (ayni: boolean) => {
    if (adim.ad !== "dogrula") {
      return;
    }
    setAdim({ ...adim, bekliyor: true });
    let oldu = false;
    try {
      oldu = await kabuk.eslesmeyiBitir(ayni);
    } catch (sorun) {
      console.warn("phoenix: the pairing was not finished", sorun);
    }
    if (oldu) {
      setAdim({ ad: "bagli" });
    } else {
      setHata(ayni ? m.olmadi : null);
      setAdim({ ad: "okut" });
    }
  };

  if (adim.ad === "bagli") {
    return (
      <main className="mbl-kaydir mbl-ortala">
        <div className="mbl-bitti">
          <span className="mbl-tamam">
            <Simge ad="check" boyut={30} />
          </span>
          <h1>{m.baglandi}</h1>
          <p>{m.yetkiNotu}</p>
          <span className="pill">{m.simdilikOkuma}</span>
        </div>
        <button type="button" className="mbl-dugme mbl-ana" onClick={onBitti}>
          {m.devam}
        </button>
      </main>
    );
  }
  if (adim.ad === "dogrula") {
    return (
      <>
        <header className="mbl-ust">
          <div className="pcol">
            <h1>{m.dogrula}</h1>
            <span>{m.dogrulaAlt}</span>
          </div>
        </header>
        <main className="mbl-kaydir mbl-ortala">
          <div className="mbl-kart mbl-orta">
            <output className="mbl-sayi mono" aria-label={m.dogrula}>
              {ikiyeBol(adim.kod)}
            </output>
            <p>{adim.bekliyor ? m.bekliyor : m.bilgisayardaki}</p>
          </div>
          <div className="mbl-iki">
            <button
              type="button"
              className="mbl-dugme"
              disabled={adim.bekliyor}
              onClick={() => void bitir(false)}
            >
              {m.degil}
            </button>
            <button
              type="button"
              className="mbl-dugme mbl-ana"
              disabled={adim.bekliyor}
              onClick={() => void bitir(true)}
            >
              {m.ayni}
            </button>
          </div>
        </main>
      </>
    );
  }
  return (
    <>
      <header className="mbl-ust">
        <button type="button" className="ibtn mbl-geri" aria-label={m.geri} onClick={onGeri}>
          <Simge ad="chevr" boyut={22} />
        </button>
        <h1 className="mbl-kisa">{m.baglan}</h1>
      </header>
      <main className="mbl-kaydir mbl-ortala">
        {hata && (
          <p className="mbl-hata" role="alert">
            <Simge ad="alert" boyut={16} />
            {hata}
          </p>
        )}
        <p>{adim.ad === "okut" ? m.okutNasil : m.elleNasil}</p>
        {adim.ad === "okut" ? (
          <>
            <Kamera onKod={basla} />
            <button type="button" className="mbl-dugme" onClick={() => setAdim({ ad: "elle" })}>
              {m.elleGir}
            </button>
          </>
        ) : (
          <ElleGir onKod={basla} onVazgec={() => setAdim({ ad: "okut" })} />
        )}
      </main>
    </>
  );
}

function sorunMetni(sorun: unknown, m: MobilMetinleri): string {
  switch (sorunMu(sorun) ? sorun.kind : null) {
    case "bad_code":
      return m.gecersiz;
    case "other_digits":
      return m.yanlisSayi;
    case "not_kept":
      return m.saklanmadi;
    default:
      return m.cevapYok;
  }
}

function Kamera({ onKod }: { onKod: (kod: string) => void }) {
  const m = useMobilMetinleri();
  const video = useRef<HTMLVideoElement>(null);
  const yok = useKamera(video, onKod);
  return (
    <div className="mbl-kamera">
      {!yok && <video ref={video} muted playsInline aria-label={m.cerceveIcine} />}
      <span className="mbl-kose" aria-hidden="true" />
      <p>{yok ? m.kameraYok : m.cerceveIcine}</p>
    </div>
  );
}

interface ElleGirProps {
  /** Ends once it is known whether the number was right. */
  onKod: (kod: string) => Promise<void>;
  onVazgec: () => void;
}

/** The last digit sends the number; there is nothing more to press. */
function ElleGir({ onKod, onVazgec }: ElleGirProps) {
  const m = useMobilMetinleri();
  const [kod, setKod] = useState("");
  const [araniyor, setAraniyor] = useState(false);
  const yaz = async (yeni: string) => {
    setKod(yeni);
    if (yeni.length === HANE) {
      setAraniyor(true);
      await onKod(yeni);
      setAraniyor(false);
      setKod("");
    }
  };
  return (
    <>
      <KodKutulari etiket={m.kodYaz} kod={kod} kapali={araniyor} onKod={(yeni) => void yaz(yeni)} />
      <p className="mbl-ortada" role="status">
        {araniyor && m.araniyor}
      </p>
      <button type="button" className="mbl-dugme" onClick={onVazgec}>
        {m.geri}
      </button>
    </>
  );
}
